import { useState, useEffect, useRef } from "react";
import PropTypes from "prop-types";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useNavigate } from "react-router-dom";
import axiosInstance from "src/utils/axiosInstance";
import { ekstrakInfoGalatUnggah } from "src/utils/galatUnggah";
import { kirimUnggah } from "src/utils/unggah";
import PageContainer from "src/components/container/PageContainer";
import ParentCard from "src/components/shared/ParentCard";
import Alerts from "src/components/alerts/Alerts";
import AlertStatusUnggah from "src/components/berkas/AlertStatusUnggah";
import TungguPotretFormEdit from "src/components/berkas/TungguPotretFormEdit";
import usePotretFormEdit from "src/components/berkas/usePotretFormEdit";
import { kunciSimpanEdit } from "src/components/berkas/potretFormEdit";
import { turunkanKunciKirim } from "src/components/berkas/keadaanFormUnggah";
import {
  KONFIG_DAFTAR_UNGGAH,
  invalidasiDaftarUnggah,
  muatUlangDaftarLayar,
} from "src/components/berkas/muatUlangDaftar";
import PrestasiSiswaEditForm from "src/apps/admin-sekolah/prestasi-siswa/Edit/PrestasiSiswaEditForm";
import {
  bangunFormDataPrestasiSiswa,
  parseTanggalLokal,
  validasiBerkasFotoPrestasi,
  validasiBerkasPrestasiGabungan,
  validasiBerkasSertifikatPrestasi,
} from "src/apps/admin-sekolah/prestasi-siswa/prestasiHelper";

const ANGGOTA_KOSONG = Object.freeze([]);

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

      tanggal_pencapaian: parseTanggalLokal(data.tanggal_pencapaian),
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
    throw Object.assign(new Error(msg), { pesanPengguna: msg });
  }
};

const PrestasiSiswaEdit = () => {
  const { id } = useParams();
  const { potret, status, galat, cobaLagi } = usePotretFormEdit({
    id,
    queryKey: ["PrestasiSiswa", id],
    queryFn: () => fetchPrestasiSiswaById(id),
    mutationKey: kunciSimpanEdit("PrestasiSiswa", id),
  });

  return (
    <PageContainer
      title="Form Edit Prestasi Siswa"
      description="Form Edit Prestasi Siswa"
    >
      <ParentCard title="Form Edit Prestasi Siswa">
        {potret ? (
          <IsiPrestasiSiswaEdit key={`${potret.id}-${potret.versi}`} id={id} awal={potret.data} />
        ) : (
          <TungguPotretFormEdit status={status} galat={galat} onCobaLagi={cobaLagi} />
        )}
      </ParentCard>
    </PageContainer>
  );
};

/**
 * Isi form edit. Nilai awal isian dan `anggotaAwal` berasal dari potret yang sama (`awal`),
 * dan komponen ini dipasang ulang (key) bila id berganti.
 */
const IsiPrestasiSiswaEdit = ({ id, awal }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const terpasangRef = useRef(true);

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

  const [prestasiData, setPrestasiData] = useState(() => ({ ...awal }));

  const [filesState, setFilesState] = useState({
    bukti_sertifikat: null,
    foto_kegiatan: null,
  });

  const mutation = useMutation({
    mutationKey: kunciSimpanEdit("PrestasiSiswa", id),
    mutationFn: (formData) =>
      kirimUnggah({
        metode: "put",
        url: `/api/v1/admin-sekolah/prestasi-siswa/${id}`,
        data: formData,
        onStatus: (status) => {
          if (terpasangRef.current) setStatusUnggah(status);
        },
      }),
    onSuccess: (response) => {
      invalidasiDaftarUnggah(queryClient, "prestasiSiswa", [["PrestasiSiswa", id]]);
      if (!terpasangRef.current) return;
      setStatusUnggah(null);
      setGalatUnggah(null);
      setSuccess(response.data.msg || "Prestasi siswa berhasil diperbarui");
      setTimeout(() => {
        if (terpasangRef.current) navigate("/dashboard/admin-sekolah/prestasi-siswa");
      }, 3000);
    },
    onError: (err) => {
      if (!terpasangRef.current) return;
      setStatusUnggah(null);
      const info = ekstrakInfoGalatUnggah(err);
      if (info.dibatalkan) return;
      setGalatUnggah(info);
      setError("");
    }
  });

  const kunci = turunkanKunciKirim({ mutasi: mutation, galatUnggah });

  const handleChange = (event) => {
    if (kunci.isianTerkunci) return;
    const { name, value } = event.target;
    setPrestasiData((prev) => ({
      ...prev,
      [name]: value
    }));
  };

  const handleDateChange = (date) => {
    if (kunci.isianTerkunci) return;
    setPrestasiData((prev) => ({
      ...prev,
      tanggal_pencapaian: date || null,
    }));
  };

  const berkasSertifikat = awal.berkas ?? null;
  const anggotaAwal = Array.isArray(awal.anggota) ? awal.anggota : ANGGOTA_KOSONG;

  const handleFileChange = (fieldName, file) => {
    if (kunci.isianTerkunci) return;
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

  const kirimPerubahan = () => {
    if (kunci.tombolSimpanTerkunci || !prestasiData) return;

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

    setError("");
    setGalatUnggah(null);
    setStatusUnggah(null);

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

  const handleSubmit = (event) => {
    event.preventDefault();
    kirimPerubahan();
  };

  const handleCancel = () => {
    navigate(-1);
  };

  return (
    <>
      <Alerts error={error} success={success} />
      <AlertStatusUnggah
        statusUnggah={statusUnggah}
        galatUnggah={galatUnggah}
        labelDaftar={KONFIG_DAFTAR_UNGGAH.prestasiSiswa.labelDaftar}
        daftarAktifDiHalaman={KONFIG_DAFTAR_UNGGAH.prestasiSiswa.daftarAktifDiHalaman}
        sedangMengirim={mutation.isPending}
        onTutup={() => setGalatUnggah(null)}
        onPeriksaDaftar={() => {
          invalidasiDaftarUnggah(queryClient, "prestasiSiswa", [["PrestasiSiswa", id]]);
          navigate(KONFIG_DAFTAR_UNGGAH.prestasiSiswa.ruteDaftar);
        }}
        onMuatUlang={() =>
          muatUlangDaftarLayar(queryClient, "prestasiSiswa", [
            ["PrestasiSiswa", id],
            ["siswaOptions"],
            ["ekskulOptions"],
          ])
        }
        onCobaLagi={kirimPerubahan}
      />
      <PrestasiSiswaEditForm
        prestasiData={prestasiData || {}}
        berkasSertifikat={berkasSertifikat}
        anggotaAwal={anggotaAwal}
        siapMuatDropdown
        handleChange={handleChange}
        handleSubmit={handleSubmit}
        handleCancel={handleCancel}
        handleDateChange={handleDateChange}
        handleFileChange={handleFileChange}
        filesState={filesState}
        isLoading={false}
        isSubmitting={kunci.prosesAtauSelesai}
        isianTerkunci={kunci.isianTerkunci}
        disabledSubmit={kunci.terkunciHasilTidakPasti}
      />
    </>
  );
};

IsiPrestasiSiswaEdit.propTypes = {
  id: PropTypes.string.isRequired,
  awal: PropTypes.object.isRequired,
};

export default PrestasiSiswaEdit;
