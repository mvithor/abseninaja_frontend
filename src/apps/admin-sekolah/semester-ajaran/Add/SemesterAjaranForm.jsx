import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  MenuItem,
  Typography
} from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Grid from "@mui/material/Grid";
import CustomFormLabel from "src/components/forms/theme-elements/CustomFormLabel";
import SubmitButton from "src/components/button-group/SubmitButton";
import CancelButton from "src/components/button-group/CancelButton";
import CustomSelect from "src/components/forms/theme-elements/CustomSelect";
import axiosInstance from "src/utils/axiosInstance";
import DialogKonfirmasiTanpaOffering from "../DialogKonfirmasiTanpaOffering";
import {
  KEADAAN_AWAL_FORM_TAMBAH_SEMESTER,
  KEADAAN_AWAL_KONFIRMASI_SEMESTER,
  aksiDialogTambahSemester,
  buatPermintaanTambahSemester,
  alamatBukaSalin,
  idSemesterDariRespons,
  OPSI_MUTASI_SEMESTER,
  kirimSemesterTerkunci,
  klasifikasiGalatSemester,
  galatDiIsianTanggal,
  navigasiSesudahTambahSemester,
  pesanGalatPengguna,
  reducerKonfirmasiSemester,
} from "../aktivasiSemester";
import IsianTanggalSemester from "../IsianTanggalSemester";
import DialogKonfirmasiTanggal from "../DialogKonfirmasiTanggal";
import { keteranganTanggal, rencanaSimpanTanggal } from "../tanggalSemester";

const semesterOptions = [
  { value: "ganjil", label: "Ganjil" },
  { value: "genap", label: "Genap" }
];

const isAktifOptions = [
  { value: "true", label: "Aktif" },
  { value: "false", label: "Nonaktif" }
];

const isLockedOptions = [
  { value: "true", label: "Terkunci" },
  { value: "false", label: "Terbuka" }
];

const fetchTahunAjaran = async () => {
  const response = await axiosInstance.get("/api/v1/admin-sekolah/dropdown/tahun-ajaran");
  return response.data.data || [];
};

const SemesterAjaranForm = ({ setSuccess, setError }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [formState, setFormState] = useState(() => ({ ...KEADAAN_AWAL_FORM_TAMBAH_SEMESTER }));
  const [konfirmasi, dispatchKonfirmasi] = useReducer(
    reducerKonfirmasiSemester,
    KEADAAN_AWAL_KONFIRMASI_SEMESTER,
  );

  const [localError, setLocalError] = useState("");
  const [galatTanggal, setGalatTanggal] = useState("");
  // permintaan yang menunggu persetujuan lama semester: { ringkasan, permintaan }
  const [tanggalTertunda, setTanggalTertunda] = useState(null);
  const kunciKirimRef = useRef(false);

  const {
    data: tahunRows = [],
    isLoading: loadingTahun,
    isError: tahunError,
    error: tahunErr,
  } = useQuery({
    queryKey: ["tahun-ajaran-dropdown"],
    queryFn: fetchTahunAjaran,
  });

  // Galat memuat dropdown tahun ajaran: v5 tidak lagi memanggil onError pada useQuery,
  // jadi pesannya dimunculkan lewat efek yang mengamati status query.
  useEffect(() => {
    if (!tahunError) return undefined;
    setError(pesanGalatPengguna(tahunErr, "Gagal memuat data tahun ajaran"));
    setSuccess("");
    return undefined;
  }, [tahunError, tahunErr, setError, setSuccess]);

  // BE dropdown sudah kirim yang "terbuka" saja → FE tidak perlu filter is_locked lagi
  const tahunOptions = useMemo(() => {
    return (tahunRows || []).map((x) => ({
      value: x.id,
      label: x.tahun_ajaran,
    }));
  }, [tahunRows]);

  useEffect(() => {
    // kalau opsi tahun ajaran berubah dan id yang dipilih sudah tidak valid, reset
    if (formState.tahun_ajaran_id && !tahunOptions.some((o) => o.value === formState.tahun_ajaran_id)) {
      setFormState((prev) => ({ ...prev, tahun_ajaran_id: "" }));
      setTanggalTertunda(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tahunOptions]);

  const mutation = useMutation({
    ...OPSI_MUTASI_SEMESTER,
    mutationKey: ["tambahSemester"],
    mutationFn: async (permintaan) => {
      const response = await axiosInstance.post(permintaan.url, permintaan.data);
      return response.data;
    },
    onSuccess: (data, permintaan) => {
      dispatchKonfirmasi({ type: "SELESAI" });
      // daftar semester wajib memuat semester baru (alat salin dibuka dari daftar lewat ?salin=)
      queryClient.invalidateQueries({ queryKey: ["semester"] });
      if (permintaan?.lanjutSalin) {
        // semester tersimpan NONAKTIF; langsung buka alat salin untuk semester baru ini
        navigate(alamatBukaSalin(idSemesterDariRespons(data)));
        return;
      }
      setSuccess(data?.msg || "Semester berhasil ditambahkan");
      setError("");
      setLocalError("");
      setGalatTanggal("");
    },
    onError: (err, variables) => {
      const info = klasifikasiGalatSemester(err, {
        pesanBawaan: "Terjadi kesalahan saat menambahkan data semester ajaran",
      });
      if (info.jenis === "KONFIRMASI_TANPA_OFFERING") {
        dispatchKonfirmasi({ type: "BUTUH_KONFIRMASI", pesan: info.pesan, payload: variables?.data });
        setError("");
        setSuccess("");
        setLocalError("");
        return;
      }
      dispatchKonfirmasi({ type: "SELESAI" });
      const diIsian = galatDiIsianTanggal(info);
      setGalatTanggal(diIsian ? info.pesan : "");
      setError(diIsian ? "" : info.pesan);
      setSuccess("");
      setLocalError("");
    },
    onSettled: () => {
      kunciKirimRef.current = false;
    },
  });

  // kembali ke daftar sesudah berhasil; timer dibersihkan bila layar ditinggalkan lebih dulu
  const navigasiSukses = navigasiSesudahTambahSemester({ berhasil: mutation.isSuccess, permintaan: mutation.variables });
  const alamatSukses = navigasiSukses?.alamat ?? null;
  const tundaSukses = navigasiSukses?.tundaMs ?? 0;
  useEffect(() => {
    if (!alamatSukses) return undefined;
    const t = setTimeout(() => navigate(alamatSukses), tundaSukses);
    return () => clearTimeout(t);
  }, [alamatSukses, tundaSukses, navigate]);

  const terkunci = () =>
    kirimSemesterTerkunci({
      sedangMengirim: mutation.isPending,
      sudahBerhasil: mutation.isSuccess,
      kunciKirim: kunciKirimRef.current,
    });
  const tampilTerkunci = kirimSemesterTerkunci({
    sedangMengirim: mutation.isPending,
    sudahBerhasil: mutation.isSuccess,
  });

  const handleChange = (event) => {
    if (terkunci()) return;
    const { name, value } = event.target;
    dispatchKonfirmasi({ type: "ISIAN_DIUBAH" });
    setLocalError("");
    setGalatTanggal("");
    // persetujuan lama semester hanya berlaku untuk isian saat ditanyakan
    setTanggalTertunda(null);

    // Guard: tidak boleh aktif + terkunci
    if (name === "is_aktif") {
      setFormState((prevState) => ({
        ...prevState,
        is_aktif: value,
        is_locked: value === "true" ? "false" : prevState.is_locked,
      }));
      return;
    }

    if (name === "is_locked") {
      setFormState((prevState) => ({
        ...prevState,
        is_locked: value,
        is_aktif: value === "true" ? "false" : prevState.is_aktif,
      }));
      return;
    }

    setFormState((prevState) => ({
      ...prevState,
      [name]: value,
    }));
  };

  const kirim = (permintaan) => {
    kunciKirimRef.current = true;
    dispatchKonfirmasi({ type: "MULAI_KIRIM_NORMAL" });
    mutation.mutate(permintaan);
  };

  const handleKonfirmasiTanggal = () => {
    if (terkunci() || !tanggalTertunda) return;
    setTanggalTertunda(null);
    kirim(tanggalTertunda.permintaan);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (terkunci()) return;
    setLocalError("");
    setGalatTanggal("");
    setError("");

    if (!formState.tahun_ajaran_id) {
      setLocalError("Tahun ajaran wajib dipilih");
      return;
    }

    if (!formState.semester) {
      setLocalError("Semester wajib dipilih");
      return;
    }

    if (formState.is_aktif === "true" && formState.is_locked === "true") {
      setLocalError("Semester aktif tidak boleh dalam kondisi terkunci");
      return;
    }

    const rencana = rencanaSimpanTanggal(formState);
    if (rencana.galat) {
      setGalatTanggal(rencana.galat);
      return;
    }

    const permintaan = buatPermintaanTambahSemester(rencana.isian);
    if (rencana.konfirmasi) {
      setTanggalTertunda({ ringkasan: rencana.konfirmasi, permintaan });
      return;
    }
    kirim(permintaan);
  };

  // satu jalur kirim ulang dari dialog tanpa offering: tetap aktifkan, atau simpan nonaktif lalu salin
  const kirimUlangDariDialog = (buatPermintaan) => {
    if (terkunci()) return;
    const permintaanUlang = buatPermintaan(konfirmasi);
    if (!permintaanUlang) return;
    kunciKirimRef.current = true;
    mutation.mutate(permintaanUlang);
  };
  const aksiDialog = aksiDialogTambahSemester(kirimUlangDariDialog);

  const handleCancel = () => {
    navigate(-1);
  };

  return (
    <Box component="form" onSubmit={handleSubmit} sx={{ mt: -4 }}>
      <Grid container spacing={2} rowSpacing={1}>
        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="semester" sx={{ mt: 1.85 }}>Semester</CustomFormLabel>
          <CustomSelect
            id="semester"
            name="semester"
            value={formState.semester}
            onChange={handleChange}
            fullWidth
            required
            disabled={tampilTerkunci}
          >
            <MenuItem value="">Pilih Semester</MenuItem>
            {semesterOptions.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </CustomSelect>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="tahun_ajaran_id" sx={{ mt: 1.85 }}>Tahun Ajaran</CustomFormLabel>
          <CustomSelect
            id="tahun_ajaran_id"
            name="tahun_ajaran_id"
            value={formState.tahun_ajaran_id}
            onChange={handleChange}
            fullWidth
            required
            disabled={loadingTahun || tampilTerkunci}
          >
            <MenuItem value="">
              {loadingTahun ? "Memuat tahun ajaran..." : "Pilih Tahun Ajaran (Terbuka)"}
            </MenuItem>

            {tahunOptions.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </CustomSelect>

          {!!localError && (
            <Typography variant="caption" color="error">
              {localError}
            </Typography>
          )}
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="is_aktif" sx={{ mt: 1.85 }}>Status</CustomFormLabel>
          <CustomSelect
            id="is_aktif"
            name="is_aktif"
            value={formState.is_aktif}
            onChange={handleChange}
            fullWidth
            required
            disabled={tampilTerkunci}
          >
            {isAktifOptions.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </CustomSelect>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="is_locked" sx={{ mt: 1.85 }}>Status Penguncian</CustomFormLabel>
          <CustomSelect
            id="is_locked"
            name="is_locked"
            value={formState.is_locked}
            onChange={handleChange}
            fullWidth
            required
            disabled={tampilTerkunci}
          >
            {isLockedOptions.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </CustomSelect>
        </Grid>

        <IsianTanggalSemester
          nilai={{ tanggal_mulai: formState.tanggal_mulai, tanggal_selesai: formState.tanggal_selesai }}
          onChange={handleChange}
          disabled={tampilTerkunci}
          keterangan={keteranganTanggal({ aktif: formState.is_aktif === "true" })}
          galat={galatTanggal}
        />

        <Grid size={{ xs: 12 }} sx={{ display: 'flex', gap: 2, mt: 2 }}>
          <SubmitButton type="submit" isLoading={tampilTerkunci}>
            Simpan
          </SubmitButton>
          <CancelButton onClick={handleCancel}>
            Batal
          </CancelButton>
        </Grid>
      </Grid>
      <DialogKonfirmasiTanggal
        ringkasan={tanggalTertunda?.ringkasan ?? null}
        onBatal={() => setTanggalTertunda(null)}
        onKonfirmasi={handleKonfirmasiTanggal}
      />
      <DialogKonfirmasiTanpaOffering
        open={konfirmasi.terbuka}
        pesan={konfirmasi.pesan}
        memproses={mutation.isPending}
        onBatal={() => dispatchKonfirmasi({ type: "TUTUP" })}
        onKonfirmasi={aksiDialog.onKonfirmasi}
        aksiSalin={aksiDialog.aksiSalin}
      />
    </Box>
  );
};

export default SemesterAjaranForm;
