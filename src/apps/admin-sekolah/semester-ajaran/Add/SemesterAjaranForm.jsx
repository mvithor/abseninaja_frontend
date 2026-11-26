import { useEffect, useMemo, useReducer, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  MenuItem,
  Typography
} from "@mui/material";
import { useMutation, useQuery } from "@tanstack/react-query";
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
  bangunPayloadSemester,
  klasifikasiGalatSemester,
  reducerKonfirmasiSemester,
  siapkanPayloadKonfirmasiUlang,
} from "../aktivasiSemester";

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
  const [formState, setFormState] = useState(() => ({ ...KEADAAN_AWAL_FORM_TAMBAH_SEMESTER }));
  const [konfirmasi, dispatchKonfirmasi] = useReducer(
    reducerKonfirmasiSemester,
    KEADAAN_AWAL_KONFIRMASI_SEMESTER,
  );

  const [localError, setLocalError] = useState("");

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
    setError(tahunErr?.response?.data?.msg || "Gagal memuat data tahun ajaran");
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
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tahunOptions]);

  const mutation = useMutation({
    mutationKey: ["tambahSemester"],
    mutationFn: async (newSemester) => {
      const response = await axiosInstance.post("/api/v1/admin-sekolah/semester-ajaran", newSemester);
      return response.data;
    },
    onSuccess: (data) => {
      dispatchKonfirmasi({ type: "SELESAI" });
      setSuccess(data.msg);
      setError("");
      setLocalError("");
      setTimeout(() => navigate("/dashboard/admin-sekolah/semester-ajaran"), 3000);
    },
    onError: (err, variables) => {
      const info = klasifikasiGalatSemester(err, {
        pesanBawaan: "Terjadi kesalahan saat menambahkan data semester ajaran",
      });
      if (info.jenis === "KONFIRMASI_TANPA_OFFERING") {
        dispatchKonfirmasi({ type: "BUTUH_KONFIRMASI", pesan: info.pesan, payload: variables });
        setError("");
        setSuccess("");
        setLocalError("");
        return;
      }
      dispatchKonfirmasi({ type: "SELESAI" });
      setError(info.pesan);
      setSuccess("");
      setLocalError("");
    },
  });

  const handleChange = (event) => {
    const { name, value } = event.target;
    dispatchKonfirmasi({ type: "ISIAN_DIUBAH" });
    setLocalError("");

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

  const handleSubmit = (event) => {
    event.preventDefault();
    setLocalError("");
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

    dispatchKonfirmasi({ type: "MULAI_KIRIM_NORMAL" });
    const payload = bangunPayloadSemester(formState);
    mutation.mutate(payload);
  };

  const handleKonfirmasiTanpaOffering = () => {
    if (mutation.isPending) return;
    const payloadUlang = siapkanPayloadKonfirmasiUlang(konfirmasi);
    if (!payloadUlang) return;
    mutation.mutate(payloadUlang);
  };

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
            disabled={loadingTahun}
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
          >
            {isLockedOptions.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </CustomSelect>
        </Grid>

        <Grid size={{ xs: 12 }} sx={{ display: 'flex', gap: 2, mt: 2 }}>
          <SubmitButton type="submit" loading={mutation.isPending}>
            Simpan
          </SubmitButton>
          <CancelButton onClick={handleCancel}>
            Batal
          </CancelButton>
        </Grid>
      </Grid>
      <DialogKonfirmasiTanpaOffering
        open={konfirmasi.terbuka}
        pesan={konfirmasi.pesan}
        memproses={mutation.isPending}
        onBatal={() => dispatchKonfirmasi({ type: "TUTUP" })}
        onKonfirmasi={handleKonfirmasiTanpaOffering}
      />
    </Box>
  );
};

export default SemesterAjaranForm;
