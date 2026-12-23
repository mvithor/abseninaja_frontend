import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useNavigate } from "react-router-dom";
import axiosInstance from "src/utils/axiosInstance";
import PageContainer from "src/components/container/PageContainer";
import ParentCard from "src/components/shared/ParentCard";
import Alerts from "src/components/alerts/Alerts";
import PegawaiGuruEditForm from "src/apps/admin-sekolah/data-guru/Edit/PegawaiEditForm";
import { muatUlangDasborGuru } from 'src/apps/admin-sekolah/kunciAngkaDasbor';
import { tanggalKeYMD } from 'src/components/forms/pemilih/formatPemilih';

const fetchPegawaiGuruById = async (id) => {
  try {
    const response = await axiosInstance.get(`/api/v1/admin-sekolah/pegawai/${id}`);
    const pegawai = response.data.data;

    // ✅ mapping sesuai response: AkunPegawai
    return {
      ...pegawai,
      name: pegawai?.AkunPegawai?.name || "",
      email: pegawai?.AkunPegawai?.email || "",
    };
  } catch (error) {
    if (process.env.NODE_ENV !== "production") {
      console.error("Error fetching pegawai:", error);
    }
    throw new Error("Terjadi kesalahan saat mengambil data pegawai. Silakan coba lagi");
  }
};

const PegawaiGuruEdit = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [guruData, setGuruData] = useState({
    name: "",
    email: "",
    nip: "",
    tempat_lahir: "",
    tanggal_lahir: null,
    alamat: "",
    nomor_telepon: "",
    kategori_pegawai_id: "",
    subkategori_pegawai_id: "",
  });

  const queryClient = useQueryClient();

  const { data, isLoading: isFetching, isError, error: queryError } = useQuery({
    queryKey: ["PegawaiGuru", id],
    queryFn: () => fetchPegawaiGuruById(id),
  });

  useEffect(() => {
    if (data) {
      setGuruData(data);
    }
  }, [data]);

  const mutation = useMutation({
    mutationFn: async (payload) => {
      const response = await axiosInstance.put(`/api/v1/admin-sekolah/pegawai/${id}`, payload);
      return response.data;
    },
    onSuccess: (res) => {
      setSuccess(res.msg || "Data pegawai berhasil diperbarui");
      queryClient.invalidateQueries({ queryKey: ["PegawaiGuru", id] });
      queryClient.invalidateQueries({ queryKey: ["pegawaiGuru"] });
      muatUlangDasborGuru(queryClient);
      setTimeout(() => {
        navigate("/dashboard/admin-sekolah/pegawai/guru");
      }, 1500);
    },
    onError: (err) => {
      const errorDetails = err?.response?.data?.errors || [];
      const errorMsg = err?.response?.data?.msg || err?.message || "Terjadi kesalahan saat memperbarui data pegawai.";
      if (errorDetails.length > 0) setError(errorDetails.join(", "));
      else setError(errorMsg);
      setTimeout(() => setError(""), 3000);
    },
  });

  const handleChange = (event) => {
    const { name, value } = event.target;

    setGuruData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!guruData) return;

    // Pemilih memberi Date: dikirim sebagai tanggal kalendernya. Teks tersimpan diteruskan apa adanya.
    const { tanggal_lahir } = guruData;

    const payload = {
      data: {
        id: guruData.id,
        kategori_pegawai_id: guruData.kategori_pegawai_id,
        subkategori_pegawai_id: guruData.subkategori_pegawai_id || null,
        nip: guruData.nip || null,
        tempat_lahir: guruData.tempat_lahir || null,
        tanggal_lahir: tanggal_lahir instanceof Date ? tanggalKeYMD(tanggal_lahir) : tanggal_lahir,
        alamat: guruData.alamat || null,
        nomor_telepon: guruData.nomor_telepon || null,
        user_id: guruData.user_id,
        sekolah_id: guruData.sekolah_id,
        User: {
          name: guruData.name,
          email: guruData.email,
        },
      },
    };

    mutation.mutate(payload);
  };

  const handleCancel = () => {
    navigate(-1);
  };

  return (
    <PageContainer title="Form Edit Pegawai Guru" description="Form Edit Pegawai Guru">
      <ParentCard title="Form Edit Pegawai Guru">
        <Alerts error={error || (isError && queryError?.message)} success={success} />

        <PegawaiGuruEditForm
          guruData={guruData || {}}
          handleChange={handleChange}
          handleSubmit={handleSubmit}
          handleCancel={handleCancel}
          isLoading={isFetching || mutation.isPending}
        />
      </ParentCard>
    </PageContainer>
  );
};

export default PegawaiGuruEdit;
