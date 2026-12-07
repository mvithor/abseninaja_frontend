import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import PropTypes from "prop-types";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useNavigate } from "react-router-dom";
import { Alert } from "@mui/material";
import axiosInstance from "src/utils/axiosInstance";
import PageContainer from "src/components/container/PageContainer";
import ParentCard from "src/components/shared/ParentCard";
import Alerts from "src/components/alerts/Alerts";
import AlertOtomatis from "src/components/alerts/AlertOtomatis";
import TungguPotretFormEdit from "src/components/berkas/TungguPotretFormEdit";
import usePotretFormEdit from "src/components/berkas/usePotretFormEdit";
import { kunciSimpanEdit } from "src/components/berkas/potretFormEdit";
import SemesterAjaranEditForm from "src/apps/admin-sekolah/semester-ajaran/Edit/SemesterAjaranEditForm";
import DialogKonfirmasiTanpaOffering from "src/apps/admin-sekolah/semester-ajaran/DialogKonfirmasiTanpaOffering";
import {
  KEADAAN_AWAL_KONFIRMASI_SEMESTER,
  buatPermintaanUbahSemester,
  buatPermintaanUbahSemesterUlang,
  alamatBukaSalin,
  OPSI_MUTASI_SEMESTER,
  kirimSemesterTerkunci,
  klasifikasiGalatSemester,
  galatDiIsianTanggal,
  pesanGalatPengguna,
  reducerKonfirmasiSemester,
} from "src/apps/admin-sekolah/semester-ajaran/aktivasiSemester";
import {
  KUNCI_TAHUN_AJARAN_DROPDOWN,
  OPSI_KUERI_TAHUN_EDIT,
  TAHUN_AJARAN_KOSONG,
  batasPembaruanTahun,
  isiAwalDariKueriTahun,
  opsiTahunAjaranEdit,
  opsiTahunTampil,
  statusTungguEditSemester,
  tahunAjaranSegar,
} from "src/apps/admin-sekolah/semester-ajaran/Edit/formEditSemester";
import {
  keteranganTanggal,
  rencanaSimpanTanggal,
  serverTanpaTanggal,
  tanggalTersimpan,
} from "src/apps/admin-sekolah/semester-ajaran/tanggalSemester";
import DialogKonfirmasiTanggal from "src/apps/admin-sekolah/semester-ajaran/DialogKonfirmasiTanggal";

const DAFTAR_SEMESTER = "/dashboard/admin-sekolah/semester-ajaran";

const fetchSemesterAjaranById = async (id) => {
  try {
    const response = await axiosInstance.get(`/api/v1/admin-sekolah/semester-ajaran/${id}`);
    return response.data.data;
  } catch (error) {
    const bawaan = "Data semester belum dapat dimuat";
    const msg = pesanGalatPengguna(error, bawaan);
    throw Object.assign(new Error(msg), msg !== bawaan ? { pesanPengguna: msg } : {});
  }
};

const fetchTahunAjaran = async () => {
  const response = await axiosInstance.get("/api/v1/admin-sekolah/dropdown/tahun-ajaran");
  return response.data.data || TAHUN_AJARAN_KOSONG;
};

/**
 * Pembungkus: form hanya dipasang sesudah potret detail yang segar (bukan cache lama) DAN daftar tahun ajaran yang
 * dimuat SESUDAH layar dipasang (HIGH-2), sehingga isi awalnya sama untuk semua urutan kedatangan (W-1).
 */
const SemesterAjaranEdit = () => {
  const { id } = useParams();
  const queryClient = useQueryClient();
  // cache tahun ajaran dari layar lain (tambah/ubah sebelumnya) tidak dihitung segar
  const [batasTahun] = useState(() => batasPembaruanTahun(queryClient.getQueryState(KUNCI_TAHUN_AJARAN_DROPDOWN)));
  const { potret, status, galat, cobaLagi } = usePotretFormEdit({
    id,
    queryKey: ["semester", id],
    queryFn: () => fetchSemesterAjaranById(id),
    mutationKey: kunciSimpanEdit("semester", id),
  });
  const kueriTahun = useQuery({
    ...OPSI_KUERI_TAHUN_EDIT,
    queryKey: KUNCI_TAHUN_AJARAN_DROPDOWN,
    queryFn: fetchTahunAjaran,
  });
  const keadaanTahun = queryClient.getQueryState(KUNCI_TAHUN_AJARAN_DROPDOWN);
  const tahunSiap = tahunAjaranSegar({
    status: kueriTahun.status,
    fetchStatus: kueriTahun.fetchStatus,
    dataUpdateCount: keadaanTahun?.dataUpdateCount,
    errorUpdateCount: keadaanTahun?.errorUpdateCount,
    batas: batasTahun,
  });
  // sekali segar tetap segar: muat ulang daftar di latar (mis. fokus jendela) tidak melepas form beserta isiannya
  const [tahunPernahSegar, setTahunPernahSegar] = useState(false);
  useEffect(() => {
    if (tahunSiap) setTahunPernahSegar(true);
  }, [tahunSiap]);
  const tahunBolehDipakai = tahunSiap || tahunPernahSegar;

  return (
    <PageContainer title="Edit Semester" description="Formulir edit data semester ajaran">
      <ParentCard title="Edit Semester Ajaran">
        {potret && tahunBolehDipakai ? (
          <IsiSemesterAjaranEdit
            key={`${potret.id}-${potret.versi}`}
            id={id}
            awal={potret.data}
            kueriTahun={kueriTahun}
          />
        ) : (
          <TungguPotretFormEdit
            status={statusTungguEditSemester({
              adaPotret: Boolean(potret), statusPotret: status, tahunSiap: tahunBolehDipakai, fetchStatusTahun: kueriTahun.fetchStatus,
            })}
            galat={galat}
            onCobaLagi={cobaLagi}
          />
        )}
      </ParentCard>
    </PageContainer>
  );
};

const IsiSemesterAjaranEdit = ({ id, awal, kueriTahun }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const tahunRows = kueriTahun.data ?? TAHUN_AJARAN_KOSONG;
  const tahunOptions = useMemo(() => opsiTahunAjaranEdit(tahunRows), [tahunRows]);

  // isi awal dihitung sekali saat dipasang (komponen dipasang ulang lewat key bila potret berganti)
  const [isiAwal] = useState(() => isiAwalDariKueriTahun(awal, kueriTahun));
  const [semesterData, setSemesterData] = useState(isiAwal.semesterData);
  const [catatanTahun, setCatatanTahun] = useState(isiAwal.catatanTahun);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [localError, setLocalError] = useState("");
  const [galatTanggal, setGalatTanggal] = useState("");
  // permintaan yang menunggu persetujuan lama semester: { ringkasan, permintaan }
  const [tanggalTertunda, setTanggalTertunda] = useState(null);
  const tersimpan = useMemo(() => tanggalTersimpan(awal), [awal]);
  // sesudah kirim tanggal yang hasilnya belum pasti, nilai tersimpan tidak lagi diketahui: kirim tanggal apa adanya
  const [tanggalDiragukan, setTanggalDiragukan] = useState(false);
  const kunciKirimRef = useRef(false);
  const [konfirmasi, dispatchKonfirmasi] = useReducer(
    reducerKonfirmasiSemester,
    KEADAAN_AWAL_KONFIRMASI_SEMESTER,
  );

  const tahunGagal = kueriTahun.isError;
  const pesanGalatTahun = pesanGalatPengguna(kueriTahun.error, "Gagal memuat data tahun ajaran");

  const opsiTampil = useMemo(
    () => opsiTahunTampil(tahunOptions, semesterData.tahun_ajaran_id, awal?.TahunAjaran?.tahun_ajaran),
    [tahunOptions, semesterData.tahun_ajaran_id, awal],
  );

  const mutation = useMutation({
    ...OPSI_MUTASI_SEMESTER,
    mutationKey: kunciSimpanEdit("semester", id),
    mutationFn: async (permintaan) => {
      const response = await axiosInstance.put(permintaan.url, permintaan.data);
      return response.data;
    },
    onSuccess: (response) => {
      dispatchKonfirmasi({ type: "SELESAI" });
      setSuccess(response?.msg || "Semester berhasil diperbarui");
      setError("");
      setLocalError("");
      setGalatTanggal("");
      queryClient.invalidateQueries({ queryKey: ["semester"] });
    },
    onError: (err, variables) => {
      const info = klasifikasiGalatSemester(err, {
        pesanBawaan: "Gagal memperbarui data",
      });
      if (info.jenis === "KONFIRMASI_TANPA_OFFERING") {
        dispatchKonfirmasi({ type: "BUTUH_KONFIRMASI", pesan: info.pesan, payload: variables?.data });
        setError("");
        setSuccess("");
        setLocalError("");
        return;
      }
      dispatchKonfirmasi({ type: "SELESAI" });
      if (info.jenis === "HASIL_TIDAK_PASTI" && variables?.data?.tanggal_mulai) setTanggalDiragukan(true);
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

  // pindah ke daftar sesudah berhasil; timer dibersihkan bila layar ditinggalkan lebih dulu
  useEffect(() => {
    if (!mutation.isSuccess) return undefined;
    const t = setTimeout(() => navigate(DAFTAR_SEMESTER), 3000);
    return () => clearTimeout(t);
  }, [mutation.isSuccess, navigate]);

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
    if (name === "tahun_ajaran_id") setCatatanTahun("");
    setSemesterData((prevState) => ({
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

    if (!semesterData.semester) {
      setLocalError("Semester wajib dipilih");
      return;
    }

    if (!semesterData.tahun_ajaran_id) {
      setLocalError("Tahun ajaran wajib dipilih");
      return;
    }

    if (semesterData.is_aktif === "true" && semesterData.is_locked === "true") {
      setLocalError("Semester aktif tidak boleh dalam kondisi terkunci");
      return;
    }

    const rencana = rencanaSimpanTanggal(semesterData, {
      tersimpan,
      diragukan: tanggalDiragukan,
      sudahAktif: awal?.is_aktif === true,
      terkunciTersimpan: awal?.is_locked === true,
      serverLama: serverTanpaTanggal(awal),
    });
    if (rencana.galat) {
      setGalatTanggal(rencana.galat);
      return;
    }

    const permintaan = buatPermintaanUbahSemester(id, rencana.isian);
    if (rencana.konfirmasi) {
      setTanggalTertunda({ ringkasan: rencana.konfirmasi, permintaan });
      return;
    }
    kirim(permintaan);
  };

  const handleKonfirmasiTanpaOffering = () => {
    if (terkunci()) return;
    const permintaanUlang = buatPermintaanUbahSemesterUlang(id, konfirmasi);
    if (!permintaanUlang) return;
    kunciKirimRef.current = true;
    mutation.mutate(permintaanUlang);
  };

  const handleCancel = () => {
    navigate(-1);
  };

  return (
    <>
      {error && (
        <AlertOtomatis
          severity="error"
          durasi={0}
          tombolTutup
          onTutup={() => setError("")}
          sx={{ mb: 2 }}
        >
          {error}
        </AlertOtomatis>
      )}
      {tahunGagal && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {pesanGalatTahun}
        </Alert>
      )}
      {catatanTahun && (
        <Alert severity="info" sx={{ mb: 2 }}>
          {catatanTahun}
        </Alert>
      )}
      <Alerts success={success} />
      <SemesterAjaranEditForm
        semesterData={semesterData}
        tahunOptions={opsiTampil}
        loadingTahun={kueriTahun.isFetching && !kueriTahun.data}
        localError={localError}
        handleChange={handleChange}
        handleSubmit={handleSubmit}
        handleCancel={handleCancel}
        isLoading={false}
        isSubmitting={tampilTerkunci}
        keteranganTanggal={keteranganTanggal({
          tersimpan,
          aktif: semesterData.is_aktif === "true",
          sudahAktif: awal?.is_aktif === true,
          terkunci: awal?.is_locked === true,
        })}
        tanggalTerkunci={awal?.is_locked === true}
        galatTanggal={galatTanggal}
      />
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
        onKonfirmasi={handleKonfirmasiTanpaOffering}
        aksiSalin={{
          label: "Buka Alat Salin",
          keterangan:
            "Disarankan: salin mata pelajaran dan jadwal dari semester lain lebih dulu, tinjau hasilnya, lalu aktifkan semester ini. Perubahan lain di formulir ini belum disimpan.",
          onClick: () => navigate(alamatBukaSalin(id)),
        }}
      />
    </>
  );
};

IsiSemesterAjaranEdit.propTypes = {
  id: PropTypes.string.isRequired,
  awal: PropTypes.object.isRequired,
  kueriTahun: PropTypes.shape({
    data: PropTypes.array,
    status: PropTypes.string,
    isError: PropTypes.bool,
    isFetching: PropTypes.bool,
    error: PropTypes.object,
  }).isRequired,
};

export default SemesterAjaranEdit;
