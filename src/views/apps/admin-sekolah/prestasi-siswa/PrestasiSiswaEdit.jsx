import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useNavigate } from "react-router-dom";
import axiosInstance from "src/utils/axiosInstance";
import PageContainer from "src/components/container/PageContainer";
import ParentCard from "src/components/shared/ParentCard";
import Alerts from "src/components/alerts/Alerts";
import PrestasiSiswaEditForm from "src/apps/admin-sekolah/prestasi-siswa/Edit/PrestasiSiswaEditForm";
import {
  bangunFormDataPrestasiSiswa,
  validasiBerkasFotoPrestasi,
  validasiBerkasPrestasiGabungan,
  validasiBerkasSertifikatPrestasi,
} from "src/apps/admin-sekolah/prestasi-siswa/prestasiHelper";

const fetchPrestasiSiswaById = async (id) => {
  try {
    const response = await axiosInstance.get(
      `/api/v1/admin-sekolah/prestasi-siswa/${id}`
    );
    const data = response.data.data;

    return {
      id: data.id,
      nama_prestasi: data.nama_prestasi || "",
      jenis_peserta: data.jenis_peserta || "",
      kategori_sifat: data.kategori_sifat || "",
      kategori_bidang: data.kategori_bidang || "",
      tingkat: data.tingkat || "",
      peringkat: data.peringkat || "",
      penyelenggara: data.penyelenggara || "",
      deskripsi: data.deskripsi || "",
      ekskul_id: data.ekskul_id || data.ekskul?.id || "",

      tanggal_pencapaian: data.tanggal_pencapaian
        ? new Date(data.tanggal_pencapaian)
        : null,
      lokasi: data.lokasi || "",
      link_berita: data.link_berita || "",

      bukti_sertifikat_url: data.bukti_sertifikat_url || "",
      berkas: data.berkas ?? null,
      foto_kegiatan_url: data.foto_kegiatan_url || "",

      anggota: Array.isArray(data.anggota) ? data.anggota : [],
      siswa_ids: (data.anggota || []).map((a) => a.siswa_id),
    };
  } catch (error) {
    if (process.env.NODE_ENV !== "production") {
      console.error("Error fetching prestasi siswa:", error);
    }
    const msg =
      error.response?.data?.msg ||
      "Terjadi kesalahan saat mengambil data prestasi. Silakan coba lagi.";
    throw new Error(msg);
  }
};

const PrestasiSiswaEdit = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [prestasiData, setPrestasiData] = useState({
    id: "",
    nama_prestasi: "",
    jenis_peserta: "",
    kategori_sifat: "",
    kategori_bidang: "",
    tingkat: "",
    peringkat: "",
    penyelenggara: "",
    deskripsi: "",
    ekskul_id: "",
    siswa_ids: [],

    tanggal_pencapaian: null,
    lokasi: "",
    link_berita: "",
    bukti_sertifikat_url: "",
    foto_kegiatan_url: "",
  });

  const [filesState, setFilesState] = useState({
    bukti_sertifikat: null,
    foto_kegiatan: null,
  });

  const {
    data,
    isLoading: isFetching,
    isError,
    error: queryError
  } = useQuery({
    queryKey: ["PrestasiSiswa", id],
    queryFn: () => fetchPrestasiSiswaById(id)
  });

  useEffect(() => {
    if (data) {
      setPrestasiData(data);
      setFilesState({
        bukti_sertifikat: null,
        foto_kegiatan: null,
      });
    }
  }, [data]);

  const mutation = useMutation({
    mutationFn: async (formData) => {
      const response = await axiosInstance.put(
        `/api/v1/admin-sekolah/prestasi-siswa/${id}`,
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );
      return response;
    },
    onSuccess: (response) => {
      setSuccess(response.data.msg || "Prestasi siswa berhasil diperbarui");
      queryClient.invalidateQueries({ queryKey: ["PrestasiSiswa"] });
      queryClient.invalidateQueries({ queryKey: ["prestasiSiswa"] });
      setTimeout(() => {
        navigate("/dashboard/admin-sekolah/prestasi-siswa");
      }, 3000);
    },
    onError: (error) => {
      const errorDetails = error.response?.data?.errors || [];
      const errorMsg =
        error.response?.data?.msg ||
        "Terjadi kesalahan saat memperbarui data prestasi.";
      if (errorDetails.length > 0) {
        setError(errorDetails.join(", "));
      } else {
        setError(errorMsg);
      }
      setTimeout(() => setError(""), 3000);
    }
  });

  const handleChange = (event) => {
    const { name, value } = event.target;
    setPrestasiData((prev) => ({
      ...prev,
      [name]: value
    }));
  };

  const handleDateChange = (date) => {
    setPrestasiData((prev) => ({
      ...prev,
      tanggal_pencapaian: date || null,
    }));
  };

  const berkasSertifikat = data?.berkas ?? null;
  const anggotaAwal = useMemo(
    () => (Array.isArray(data?.anggota) ? data.anggota : []),
    [data]
  );

  const handleFileChange = (fieldName, file) => {
    if (!file) {
      setFilesState((prev) => ({
        ...prev,
        [fieldName]: null,
      }));
      return;
    }

    const hasilTunggal =
      fieldName === "bukti_sertifikat"
        ? validasiBerkasSertifikatPrestasi(file)
        : validasiBerkasFotoPrestasi(file);
    if (!hasilTunggal.valid) {
      setError(hasilTunggal.pesan);
      setFilesState((prev) => ({ ...prev, [fieldName]: null }));
      setTimeout(() => setError(""), 3000);
      return;
    }

    const calonBerkas = {
      buktiSertifikat: fieldName === "bukti_sertifikat" ? file : filesState.bukti_sertifikat,
      fotoKegiatan: fieldName === "foto_kegiatan" ? file : filesState.foto_kegiatan,
    };
    const hasilGabungan = validasiBerkasPrestasiGabungan(calonBerkas);
    if (!hasilGabungan.valid) {
      setError(hasilGabungan.pesan);
      setFilesState((prev) => ({ ...prev, [fieldName]: null }));
      setTimeout(() => setError(""), 3000);
      return;
    }

    setFilesState((prev) => ({
      ...prev,
      [fieldName]: file,
    }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!prestasiData) return;

    const siswaIds = prestasiData.siswa_ids || [];

    if (prestasiData.jenis_peserta === "INDIVIDU" && siswaIds.length !== 1) {
      setError("Prestasi individu harus memiliki tepat 1 siswa.");
      setTimeout(() => setError(""), 3000);
      return;
    }

    if (prestasiData.jenis_peserta === "REGU" && siswaIds.length < 2) {
      setError("Prestasi regu minimal harus memiliki 2 siswa.");
      setTimeout(() => setError(""), 3000);
      return;
    }

    const validasiGabungan = validasiBerkasPrestasiGabungan({
      buktiSertifikat: filesState.bukti_sertifikat,
      fotoKegiatan: filesState.foto_kegiatan,
    });
    if (!validasiGabungan.valid) {
      setError(validasiGabungan.pesan);
      setTimeout(() => setError(""), 3000);
      return;
    }

    const formData = bangunFormDataPrestasiSiswa({
      data: prestasiData,
      siswaIds,
      anggotaAwal,
      buktiSertifikat: filesState.bukti_sertifikat,
      fotoKegiatan: filesState.foto_kegiatan,
      adalahEdit: true,
    });

    mutation.mutate(formData);
  };

  const handleCancel = () => {
    navigate(-1);
  };

  return (
    <PageContainer
      title="Form Edit Prestasi Siswa"
      description="Form Edit Prestasi Siswa"
    >
      <ParentCard title="Form Edit Prestasi Siswa">
        <Alerts
          error={error || (isError && queryError?.message)}
          success={success}
        />
        <PrestasiSiswaEditForm
          prestasiData={prestasiData || {}}
          berkasSertifikat={berkasSertifikat}
          anggotaAwal={anggotaAwal}
          siapMuatDropdown={!isFetching}
          handleChange={handleChange}
          handleSubmit={handleSubmit}
          handleCancel={handleCancel}
          handleDateChange={handleDateChange}
          handleFileChange={handleFileChange}
          filesState={filesState}
          isLoading={isFetching || mutation.isPending}
        />
      </ParentCard>
    </PageContainer>
  );
};

export default PrestasiSiswaEdit;
