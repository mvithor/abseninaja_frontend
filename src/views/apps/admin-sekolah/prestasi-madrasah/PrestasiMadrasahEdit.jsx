import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useNavigate } from "react-router-dom";
import axiosInstance from "src/utils/axiosInstance";
import { ekstrakInfoGalatUnggah } from "src/utils/galatUnggah";
import { kirimUnggah } from "src/utils/unggah";
import PageContainer from "src/components/container/PageContainer";
import ParentCard from "src/components/shared/ParentCard";
import Alerts from "src/components/alerts/Alerts";
import AlertStatusUnggah from "src/components/berkas/AlertStatusUnggah";
import {
  apakahKirimTerkunci,
  harusInisialisasiFormEdit,
} from "src/components/berkas/keadaanFormUnggah";
import {
  KONFIG_DAFTAR_UNGGAH,
  invalidasiDaftarUnggah,
  muatUlangDaftarLayar,
} from "src/components/berkas/muatUlangDaftar";
import PrestasiMadrasahEditForm from "src/apps/admin-sekolah/prestasi-madrasah/Edit/PrestasiMadrasahEditForm";
import {
  bangunFormDataPrestasiMadrasah,
  parseTanggalLokal,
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
      tanggal_pencapaian: parseTanggalLokal(data.tanggal_pencapaian),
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
  const terpasangRef = useRef(true);
  const idTerinisialisasiRef = useRef(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [statusUnggah, setStatusUnggah] = useState(null);
  const [galatUnggah, setGalatUnggah] = useState(null);

  useEffect(() => {
    terpasangRef.current = true;
    return () => {
      terpasangRef.current = false;
    };
  }, []);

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

  // Set state sekali per id ketika data pertama kali di-fetch
  useEffect(() => {
    if (
      harusInisialisasiFormEdit({
        idSaatIni: id,
        idTerinisialisasi: idTerinisialisasiRef.current,
        dataTersedia: Boolean(data),
        dataId: data?.id,
      })
    ) {
      idTerinisialisasiRef.current = String(id);
      setPrestasiData(data);
      setFilesState({
        bukti_sertifikat: null,
        foto_kegiatan: null,
      });
    }
  }, [data, id]);

  const mutation = useMutation({
    mutationFn: (formData) =>
      kirimUnggah({
        metode: "put",
        url: `/api/v1/admin-sekolah/prestasi-madrasah/${id}`,
        data: formData,
        onStatus: (status) => {
          if (terpasangRef.current) setStatusUnggah(status);
        },
      }),
    onSuccess: (response) => {
      invalidasiDaftarUnggah(queryClient, "prestasiMadrasah", [["PrestasiMadrasah", id]]);
      if (!terpasangRef.current) return;
      setStatusUnggah(null);
      setGalatUnggah(null);
      setSuccess(response.data.msg || "Prestasi madrasah berhasil diperbarui");
      setTimeout(() => {
        if (terpasangRef.current) navigate("/dashboard/admin-sekolah/prestasi-institusi");
      }, 3000);
    },
    onError: (err) => {
      if (!terpasangRef.current) return;
      setStatusUnggah(null);
      const info = ekstrakInfoGalatUnggah(err);
      if (info.dibatalkan) return;
      setGalatUnggah(info);
      setError("");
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

  const sedangMengirimAtauSelesai = apakahKirimTerkunci({
    sedangMengirim: mutation.isPending,
    sudahBerhasil: mutation.isSuccess,
  });
  const terkunciHasilTidakPasti = Boolean(galatUnggah?.hasilTidakPasti);
  const tombolSimpanTerkunci = apakahKirimTerkunci({
    sedangMengirim: mutation.isPending,
    sudahBerhasil: mutation.isSuccess,
    hasilTidakPasti: terkunciHasilTidakPasti,
  });

  const kirimPerubahan = () => {
    if (tombolSimpanTerkunci || !prestasiData) return;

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

    setError("");
    setGalatUnggah(null);
    setStatusUnggah(null);

    const formData = bangunFormDataPrestasiMadrasah({
      data: prestasiData,
      buktiSertifikat: filesState.bukti_sertifikat,
      fotoKegiatan: filesState.foto_kegiatan,
    });

    mutation.mutate(formData);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    kirimPerubahan();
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
        <AlertStatusUnggah
          statusUnggah={statusUnggah}
          galatUnggah={galatUnggah}
          labelDaftar={KONFIG_DAFTAR_UNGGAH.prestasiMadrasah.labelDaftar}
          daftarAktifDiHalaman={KONFIG_DAFTAR_UNGGAH.prestasiMadrasah.daftarAktifDiHalaman}
          sedangMengirim={mutation.isPending}
          onTutup={() => setGalatUnggah(null)}
          onPeriksaDaftar={() => {
            invalidasiDaftarUnggah(queryClient, "prestasiMadrasah", [["PrestasiMadrasah", id]]);
            navigate(KONFIG_DAFTAR_UNGGAH.prestasiMadrasah.ruteDaftar);
          }}
          onMuatUlang={() =>
            muatUlangDaftarLayar(queryClient, "prestasiMadrasah", [["PrestasiMadrasah", id]])
          }
          onCobaLagi={kirimPerubahan}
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
          isLoading={isFetching}
          isSubmitting={sedangMengirimAtauSelesai}
          disabledSubmit={terkunciHasilTidakPasti}
        />
      </ParentCard>
    </PageContainer>
  );
};

export default PrestasiMadrasahEdit;
