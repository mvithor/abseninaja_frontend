import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useNavigate } from "react-router-dom";
import axiosInstance from "src/utils/axiosInstance";
import PageContainer from "src/components/container/PageContainer";
import ParentCard from "src/components/shared/ParentCard";
import Alerts from "src/components/alerts/Alerts";
import AlertOtomatis from "src/components/alerts/AlertOtomatis";
import SemesterAjaranEditForm from "src/apps/admin-sekolah/semester-ajaran/Edit/SemesterAjaranEditForm";
import DialogKonfirmasiTanpaOffering from "src/apps/admin-sekolah/semester-ajaran/DialogKonfirmasiTanpaOffering";
import {
  KEADAAN_AWAL_KONFIRMASI_SEMESTER,
  buatPermintaanUbahSemester,
  buatPermintaanUbahSemesterUlang,
  OPSI_MUTASI_SEMESTER,
  kirimSemesterTerkunci,
  klasifikasiGalatSemester,
  reducerKonfirmasiSemester,
} from "src/apps/admin-sekolah/semester-ajaran/aktivasiSemester";

const fetchSemesterAjaranById = async (id) => {
  const response = await axiosInstance.get(`/api/v1/admin-sekolah/semester-ajaran/${id}`);
  return response.data.data;
};

const fetchTahunAjaran = async () => {
  const response = await axiosInstance.get("/api/v1/admin-sekolah/dropdown/tahun-ajaran");
  return response.data.data || [];
};

const SemesterAjaranEdit = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [localError, setLocalError] = useState("");
  const kunciKirimRef = useRef(false);
  const [konfirmasi, dispatchKonfirmasi] = useReducer(
    reducerKonfirmasiSemester,
    KEADAAN_AWAL_KONFIRMASI_SEMESTER,
  );

  const [semesterData, setSemesterData] = useState({
    semester: "",
    tahun_ajaran_id: "",
    is_aktif: "false",
    is_locked: "false",
  });

  const { data, isLoading: isFetching, isError, error: queryError } = useQuery({
    queryKey: ["semester", id],
    queryFn: () => fetchSemesterAjaranById(id),
  });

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

  // hanya tampilkan tahun ajaran yang terbuka
  const tahunOptions = useMemo(() => {
    return (tahunRows || [])
      .filter((x) => x?.is_locked === false || x?.is_locked === undefined) // fallback kalau endpoint dropdown hanya kirim id+tahun_ajaran
      .map((x) => ({
        value: x.id,
        label: x.tahun_ajaran,
      }));
  }, [tahunRows]);

  useEffect(() => {
    if (!data) return;

    setSemesterData({
      semester: data.semester || "",
      tahun_ajaran_id: data.tahun_ajaran_id || data?.TahunAjaran?.id || "",
      is_aktif: data.is_aktif ? "true" : "false",
      is_locked: data.is_locked ? "true" : "false",
    });
  }, [data]);

  // kalau opsi tahun ajaran berubah dan id terpilih tidak valid, reset (kecuali semester locked)
  useEffect(() => {
    if (!semesterData.tahun_ajaran_id) return;

    const isSemesterLocked = semesterData.is_locked === "true";
    if (isSemesterLocked) return;

    if (!tahunOptions.some((o) => o.value === semesterData.tahun_ajaran_id)) {
      setSemesterData((prev) => ({ ...prev, tahun_ajaran_id: "" }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tahunOptions]);

  const mutation = useMutation({
    ...OPSI_MUTASI_SEMESTER,
    mutationFn: async (permintaan) => {
      const response = await axiosInstance.put(permintaan.url, permintaan.data);
      return response.data;
    },
    onSuccess: (response) => {
      dispatchKonfirmasi({ type: "SELESAI" });
      setSuccess(response.msg);
      setError("");
      setLocalError("");
      queryClient.invalidateQueries({ queryKey: ["semester"] });
      setTimeout(() => navigate("/dashboard/admin-sekolah/semester-ajaran"), 3000);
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
      setError(info.pesan);
      setSuccess("");
      setLocalError("");
    },
    onSettled: () => {
      kunciKirimRef.current = false;
    },
  });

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
    setSemesterData((prevState) => ({
      ...prevState,
      [name]: value,
    }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (terkunci()) return;

    setLocalError("");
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

    kunciKirimRef.current = true;
    dispatchKonfirmasi({ type: "MULAI_KIRIM_NORMAL" });
    const permintaan = buatPermintaanUbahSemester(id, semesterData);
    mutation.mutate(permintaan);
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

  const pesanGalat = error || (isError ? queryError?.message : "");

  return (
    <PageContainer title="Edit Semester" description="Formulir edit data semester ajaran">
      <ParentCard title="Edit Semester Ajaran">
        {pesanGalat && (
          <AlertOtomatis
            severity="error"
            durasi={0}
            tombolTutup={Boolean(error)}
            onTutup={() => setError("")}
            sx={{ mb: 2 }}
          >
            {pesanGalat}
          </AlertOtomatis>
        )}
        <Alerts success={success} />
        <SemesterAjaranEditForm
          semesterData={semesterData}
          tahunOptions={tahunOptions}
          loadingTahun={loadingTahun}
          localError={localError}
          handleChange={handleChange}
          handleSubmit={handleSubmit}
          handleCancel={handleCancel}
          isLoading={isFetching}
          isSubmitting={tampilTerkunci}
        />
      </ParentCard>
      <DialogKonfirmasiTanpaOffering
        open={konfirmasi.terbuka}
        pesan={konfirmasi.pesan}
        memproses={mutation.isPending}
        onBatal={() => dispatchKonfirmasi({ type: "TUTUP" })}
        onKonfirmasi={handleKonfirmasiTanpaOffering}
      />
    </PageContainer>
  );
};

export default SemesterAjaranEdit;
