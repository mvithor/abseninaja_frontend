import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useNavigate } from "react-router-dom";
import axiosInstance from "src/utils/axiosInstance";
import PageContainer from "src/components/container/PageContainer";
import ParentCard from "src/components/shared/ParentCard";
import Alerts from "src/components/alerts/Alerts";
import PrestasiMadrasahEditForm from "src/apps/admin-sekolah/prestasi-madrasah/Edit/PrestasiMadrasahEditForm";
import {
  bangunFormDataPrestasiMadrasah,
  validasiBerkasFotoPrestasi,
  validasiBerkasPrestasiGabungan,
  validasiBerkasSertifikatPrestasi,
} from "src/apps/admin-sekolah/prestasi-siswa/prestasiHelper";

// Fetch detail prestasi madrasah by ID
const fetchPrestasiMadrasahById = async (id) => {
  try {
    const response = await axiosInstance.get(
      `/api/v1/admin-sekolah/prestasi-madrasah/${id}`
    );
    const data = response.data.data;

    return {
      id: data.id,
      nama_prestasi: data.nama_prestasi || "",
      kategori_sifat: data.kategori_sifat || "",
      kategori_bidang: data.kategori_bidang || "",
      tingkat: data.tingkat || "",
      peringkat: data.peringkat || "",
      penyelenggara: data.penyelenggara || "",
      lokasi: data.lokasi || "",
      link_berita: data.link_berita || "",
      deskripsi: data.deskripsi || "",
      tanggal_pencapaian: data.tanggal_pencapaian
        ? new Date(data.tanggal_pencapaian)
        : null,
      bukti_sertifikat_url: data.bukti_sertifikat_url || "",
      berkas: data.berkas ?? null,
      foto_kegiatan_url: data.foto_kegiatan_url || "",
    };
  } catch (error) {
    if (process.env.NODE_ENV !== "production") {
      console.error("Error fetching prestasi madrasah:", error);
    }
    const msg =
      error.response?.data?.msg ||
      "Terjadi kesalahan saat mengambil data prestasi madrasah. Silakan coba lagi.";
    throw new Error(msg);
  }
};

const PrestasiMadrasahEdit = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [prestasiData, setPrestasiData] = useState({
    id: "",
    nama_prestasi: "",
    kategori_sifat: "",
    kategori_bidang: "",
    tingkat: "",
    peringkat: "",
    penyelenggara: "",
    tanggal_pencapaian: null,
    lokasi: "",
    link_berita: "",
    deskripsi: "",
    bukti_sertifikat_url: "",
    foto_kegiatan_url: "",
  });

  // state untuk file baru (optional)
  const [filesState, setFilesState] = useState({
    bukti_sertifikat: null,
    foto_kegiatan: null,
  });

  const {
    data,
    isLoading: isFetching,
    isError,
    error: queryError,
  } = useQuery({
    queryKey: ["PrestasiMadrasah", id],
    queryFn: () => fetchPrestasiMadrasahById(id),
  });

  // Set state ketika data berhasil di-fetch
  useEffect(() => {
    if (data) {
      setPrestasiData(data);
      // reset file baru tiap kali data berganti
      setFilesState({
        bukti_sertifikat: null,
        foto_kegiatan: null,
      });
    }
  }, [data]);

  const mutation = useMutation({
    mutationFn: async (formData) => {
      const response = await axiosInstance.put(
        `/api/v1/admin-sekolah/prestasi-madrasah/${id}`,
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
      setSuccess(response.data.msg || "Prestasi madrasah berhasil diperbarui");
      queryClient.invalidateQueries({ queryKey: ["PrestasiMadrasah"] });
      queryClient.invalidateQueries({ queryKey: ["prestasiMadrasah"] });
      setTimeout(() => {
        navigate("/dashboard/admin-sekolah/prestasi-institusi");
      }, 3000);
    },
    onError: (error) => {
      const errorDetails = error.response?.data?.errors || [];
      const errorMsg =
        error.response?.data?.msg ||
        "Terjadi kesalahan saat memperbarui data prestasi madrasah.";
      if (errorDetails.length > 0) {
        setError(errorDetails.join(", "));
      } else {
        setError(errorMsg);
      }
      setTimeout(() => setError(""), 3000);
    },
  });

  // handleChange umum untuk input text/select
  const handleChange = (event) => {
    const { name, value } = event.target;
    setPrestasiData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // handle date untuk DatePicker
  const handleDateChange = (date) => {
    setPrestasiData((prev) => ({
      ...prev,
      tanggal_pencapaian: date || null,
    }));
  };

  const berkasSertifikat = data?.berkas ?? null;

  // handle file untuk PDF & Image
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

    const hasilGabungan = validasiBerkasPrestasiGabungan({
      buktiSertifikat: fieldName === "bukti_sertifikat" ? file : filesState.bukti_sertifikat,
      fotoKegiatan: fieldName === "foto_kegiatan" ? file : filesState.foto_kegiatan,
    });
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

    const {
      nama_prestasi,
      kategori_sifat,
      kategori_bidang,
      tingkat,
      peringkat,
      penyelenggara,
      tanggal_pencapaian,
    } = prestasiData;

    if (
      !nama_prestasi ||
      !kategori_sifat ||
      !kategori_bidang ||
      !tingkat ||
      !peringkat ||
      !penyelenggara ||
      !tanggal_pencapaian
    ) {
      setError("Lengkapi seluruh field wajib bertanda *.");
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

    const formData = bangunFormDataPrestasiMadrasah({
      data: prestasiData,
      buktiSertifikat: filesState.bukti_sertifikat,
      fotoKegiatan: filesState.foto_kegiatan,
    });

    mutation.mutate(formData);
  };

  const handleCancel = () => {
    navigate(-1);
  };

  return (
    <PageContainer
      title="Form Edit Prestasi Madrasah"
      description="Form Edit Prestasi Madrasah"
    >
      <ParentCard title="Form Edit Prestasi Madrasah">
        <Alerts
          error={error || (isError && queryError?.message)}
          success={success}
        />
        <PrestasiMadrasahEditForm
          prestasiData={prestasiData || {}}
          berkasSertifikat={berkasSertifikat}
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

export default PrestasiMadrasahEdit;
