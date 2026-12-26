import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axiosInstance from "src/utils/axiosInstance";
import PageContainer from "src/components/container/PageContainer";
import ParentCard from "src/components/shared/ParentCard";
import Alerts from "src/components/alerts/Alerts";
import JadwalMapelEditForm from "src/apps/admin-sekolah/jadwal-mapel/Edit/JadwalMapelEditForm";
import { buildUpdateErrorMessage } from "src/apps/admin-sekolah/jadwal-mapel/Edit/pesanGalatEdit";
import { muatUlangAngkaDasbor } from 'src/apps/admin-sekolah/kunciAngkaDasbor';
import { useLayar, useKonfigSemester } from 'src/portals/konteksLayar';
import { PESAN_DATA_BERUBAH, dataBerubah, denganVersi } from 'src/apps/admin-sekolah/versiData';

const fetchJadwalById = async (id) => {
  const res = await axiosInstance.get(`/api/v1/admin-sekolah/jadwal-mapel/${id}`);
  return res.data.data;
};

const JadwalMapelEdit = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const layar = useLayar('jadwal-mapel');
  const konfigSemester = useKonfigSemester();
  const queryClient = useQueryClient();

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [jadwalData, setJadwalData] = useState({
    id: "",
    hari_id: "",
    waktu_id: "",
    kategori: "",
    kelas_id: "",
    offering_id: "",
    guru_id: "",
    hari: "",
    waktu: "",
    nama_kelas: "",
    nama_mapel: "",
    kode_offering: "",
    nama_guru: "",
  });

  const { data, isLoading: isFetching, isError, error: queryError } = useQuery({
    queryKey: ["jadwal-mapel", id],
    queryFn: () => fetchJadwalById(id),
  });

  useEffect(() => {
    if (!data) return;
    setJadwalData((prev) => ({
      ...prev,
      id: data.id || "",
      hari_id: data.hari_id ?? "",
      waktu_id: data.waktu_id ?? "",
      kategori: data.kategori || "",
      // Bila server tidak mengirimnya, form masih mencocokkan nama_kelas → id.
      kelas_id: data.kelas_id ?? "",
      offering_id: data.offering_id ?? "",
      guru_id: data.guru_id ?? "",
      hari: data.hari || "",
      waktu: data.waktu || "",
      nama_kelas: data.nama_kelas || "",
      nama_mapel: data.nama_mapel || "",
      kode_offering: data.kode_offering || "",
      nama_guru: data.nama_guru || "",
    }));
  }, [data]);

  const mutation = useMutation({
    mutationFn: async ({ body }) => {
      // reset alert sebelum submit
      setError("");
      setSuccess("");
      const res = await axiosInstance.put(
        denganVersi(`/api/v1/admin-sekolah/jadwal-mapel/${id}`, data?.versi),
        body,
        konfigSemester
      );
      return res.data;
    },
    onSuccess: (response) => {
      setSuccess(response?.msg || "Jadwal berhasil diperbarui");
      queryClient.invalidateQueries({ queryKey: ["jadwal-mapel", id] });
      queryClient.invalidateQueries({ queryKey: ["jadwal-mapel-paged"] });
      muatUlangAngkaDasbor(queryClient);
      setTimeout(() => navigate(layar.alamat('jadwal-mapel')), 3000);
    },
    onError: (err) => {
      if (dataBerubah(err)) {
        queryClient.invalidateQueries({ queryKey: ["jadwal-mapel", id] });
        setError(PESAN_DATA_BERUBAH);
        setTimeout(() => setError(""), 6000);
        return;
      }
      const { msg, detail } = buildUpdateErrorMessage(err);
      // Gabungkan msg + detail menjadi satu string untuk Alerts
      const fullMsg =
        Array.isArray(detail) && detail.length
          ? [msg, ...detail.map((d) => `• ${d}`)].join("\n")
          : msg;

      setError(fullMsg);
      setTimeout(() => setError(""), 6000);
    },
  });

  const handleChange = (event) => {
    const { name, value } = event.target;
    setJadwalData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (event, isKBM) => {
    event.preventDefault();
    const body = {
      hari_id: jadwalData.hari_id,
      waktu_id: jadwalData.waktu_id,
      offering_id: isKBM ? (jadwalData.offering_id || null) : null,
      guru_id: isKBM ? (jadwalData.guru_id || null) : null,
    };
    mutation.mutate({ isKBM, body });
  };

  const handleCancel = () => navigate(-1);

  return (
    <PageContainer title="Edit Jadwal" description="Edit Jadwal Mata Pelajaran">
      <ParentCard title="Form Edit Jadwal">
        <Alerts
          error={error || (isError && queryError?.message)}
          success={success}
        />
        <JadwalMapelEditForm
          jadwalData={jadwalData}
          setJadwalData={setJadwalData}
          handleChange={handleChange}
          handleSubmit={handleSubmit}
          handleCancel={handleCancel}
          isLoading={isFetching || mutation.isPending}
        />
      </ParentCard>
    </PageContainer>
  );
};

export default JadwalMapelEdit;
