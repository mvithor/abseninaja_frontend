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
import EkskulEditForm from "src/apps/admin-sekolah/ekskul/Edit/EkskulEditForm";
import { validasiBerkasLogoEkskul } from "src/apps/admin-sekolah/data-siswa/Add/imporExcelHelper";

const LARIK_KOSONG = Object.freeze([]);

const fetchEkskulById = async (id) => {
  const response = await axiosInstance.get(`/api/v1/admin-sekolah/ekskul/${id}`);
  return response.data.data;
};

const EkskulEdit = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const terpasangRef = useRef(true);
  const idTerinisialisasiRef = useRef(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [statusUnggah, setStatusUnggah] = useState(null);
  const [galatUnggah, setGalatUnggah] = useState(null);
  const [ekskulData, setEkskulData] = useState({
    nama_ekskul: "",
    deskripsi: "",
    logo_url: "",
    pembinaTerpilih: [],
    logo_file: null,
  });

  useEffect(() => {
    terpasangRef.current = true;
    return () => {
      terpasangRef.current = false;
    };
  }, []);

  const queryClient = useQueryClient();

  const { data, isLoading: isFetching, isError, error: queryError } = useQuery({
    queryKey: ["ekskul", id],
    queryFn: () => fetchEkskulById(id),
  });

  const {
    data: pegawaiOptions = LARIK_KOSONG,
    isLoading: isPegawaiLoading,
  } = useQuery({
    queryKey: ["dropdownGuru"],
    queryFn: async () => {
      const response = await axiosInstance.get("/api/v1/admin-sekolah/dropdown/guru");
      return response.data.data;
    },
  });

  useEffect(() => {
    if (
      harusInisialisasiFormEdit({
        idSaatIni: id,
        idTerinisialisasi: idTerinisialisasiRef.current,
        dataTersedia: Boolean(data && !isPegawaiLoading),
        dataId: data?.id,
      })
    ) {
      idTerinisialisasiRef.current = String(id);
      const pembinaTerpilih = pegawaiOptions.filter((pegawai) =>
        data.pembina_ids?.includes(parseInt(pegawai.id))
      );
      setEkskulData({
        nama_ekskul: data.nama_ekskul || "",
        deskripsi: data.deskripsi || "",
        logo_url: data.logo_url || "",
        pembinaTerpilih,
        logo_file: null,
      });
    }
  }, [data, pegawaiOptions, isPegawaiLoading, id]);

  const mutation = useMutation({
    mutationFn: async (payload) => {
      const formData = new FormData();
      formData.append("nama_ekskul", payload.nama_ekskul);
      formData.append("deskripsi", payload.deskripsi);
      formData.append("pembina_ids", JSON.stringify(payload.pembina_ids));
      if (payload.logo_file) {
        formData.append("logo", payload.logo_file);
      }

      return kirimUnggah({
        metode: "put",
        url: `/api/v1/admin-sekolah/ekskul/${id}`,
        data: formData,
        onStatus: (status) => {
          if (terpasangRef.current) setStatusUnggah(status);
        },
      });
    },
    onSuccess: (response) => {
      invalidasiDaftarUnggah(queryClient, "ekskul", [["ekskul", id]]);
      if (!terpasangRef.current) return;
      setStatusUnggah(null);
      setGalatUnggah(null);
      setSuccess(response.data.msg);
      setTimeout(() => {
        if (terpasangRef.current) navigate("/dashboard/admin-sekolah/ekskul");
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

  const handleChange = (event) => {
    const { name, value } = event.target;
    setEkskulData((prev) => ({
      ...prev,
      [name]: value,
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
    if (tombolSimpanTerkunci) return;
    if (ekskulData.logo_file) {
      const hasil = validasiBerkasLogoEkskul(ekskulData.logo_file);
      if (!hasil.valid) {
        setError(hasil.pesan);
        return;
      }
    }
    setError("");
    setGalatUnggah(null);
    setStatusUnggah(null);
    mutation.mutate({
      ...ekskulData,
      pembina_ids: ekskulData.pembinaTerpilih.map((p) => p.id),
    });
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    kirimPerubahan();
  };

  const handleCancel = () => {
    navigate(-1);
  };

  const handlePembinaChange = (newValue) => {
    setEkskulData((prev) => ({
      ...prev,
      pembinaTerpilih: newValue,
    }));
  };

  const handleLogoChange = (e) => {
    const file = e.target.files[0];
    if (!file) {
      setEkskulData((prev) => ({ ...prev, logo_file: null }));
      return;
    }
    const hasil = validasiBerkasLogoEkskul(file);
    if (!hasil.valid) {
      setError(hasil.pesan);
      setEkskulData((prev) => ({ ...prev, logo_file: null }));
      return;
    }
    setError("");
    setGalatUnggah(null);
    setEkskulData((prev) => ({
      ...prev,
      logo_file: file,
    }));
  };

  return (
    <PageContainer title="Edit Ekstrakurikuler" description="Edit Ekstrakurikuler">
      <ParentCard title=" Form Edit Ekstrakurikuler">
        <Alerts error={error || (isError && queryError?.message)} success={success} />
        <AlertStatusUnggah
          statusUnggah={statusUnggah}
          galatUnggah={galatUnggah}
          labelDaftar={KONFIG_DAFTAR_UNGGAH.ekskul.labelDaftar}
          daftarAktifDiHalaman={KONFIG_DAFTAR_UNGGAH.ekskul.daftarAktifDiHalaman}
          sedangMengirim={mutation.isPending}
          onTutup={() => setGalatUnggah(null)}
          onPeriksaDaftar={() => {
            invalidasiDaftarUnggah(queryClient, "ekskul", [["ekskul", id]]);
            navigate(KONFIG_DAFTAR_UNGGAH.ekskul.ruteDaftar);
          }}
          onMuatUlang={() =>
            muatUlangDaftarLayar(queryClient, "ekskul", [["ekskul", id]])
          }
          onCobaLagi={kirimPerubahan}
        />
        <EkskulEditForm
          ekskulData={ekskulData}
          pegawaiOptions={pegawaiOptions}
          handleChange={handleChange}
          handleSubmit={handleSubmit}
          handleCancel={handleCancel}
          isLoading={isFetching}
          isSubmitting={sedangMengirimAtauSelesai}
          disabledSubmit={terkunciHasilTidakPasti}
          isPegawaiLoading={isPegawaiLoading}
          onPembinaChange={handlePembinaChange}
          onLogoChange={handleLogoChange}
        />
      </ParentCard>
    </PageContainer>
  );
};

export default EkskulEdit;
