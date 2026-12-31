import { useState, useEffect, useRef } from "react";
import PropTypes from "prop-types";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { OPSI_MUTASI_TANPA_JEDA } from "src/utils/hasilTidakPasti";
import { useParams, useNavigate } from "react-router-dom";
import axiosInstance from "src/utils/axiosInstance";
import { ekstrakInfoGalatUnggah } from "src/utils/galatUnggah";
import { kosongkanBilaDitolak } from "src/utils/pilihanBerkas";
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
import EkskulEditForm from "src/apps/admin-sekolah/ekskul/Edit/EkskulEditForm";
import { validasiBerkasLogoEkskul } from "src/apps/admin-sekolah/data-siswa/Add/imporExcelHelper";
import {
  gabungkanOpsiPembina,
  idPembinaUntukKirim,
  susunPembinaAwal,
} from "src/apps/admin-sekolah/ekskul/pembinaEkskul";

const LARIK_KOSONG = Object.freeze([]);

const fetchEkskulById = async (id) => {
  try {
    const response = await axiosInstance.get(`/api/v1/admin-sekolah/ekskul/${id}`);
    return response.data.data;
  } catch (error) {
    const msg =
      error.response?.data?.msg ||
      "Terjadi kesalahan saat mengambil data ekstrakurikuler. Silakan coba lagi.";
    throw Object.assign(new Error(msg), { pesanPengguna: msg });
  }
};

const EkskulEdit = () => {
  const { id } = useParams();
  const { potret, status, galat, cobaLagi } = usePotretFormEdit({
    id,
    queryKey: ["ekskul", id],
    queryFn: () => fetchEkskulById(id),
    mutationKey: kunciSimpanEdit("ekskul", id),
  });

  return (
    <PageContainer title="Edit Ekskul" description="Edit Ekskul">
      <ParentCard title="Form Edit Ekskul">
        {potret ? (
          <IsiEkskulEdit key={`${potret.id}-${potret.versi}`} id={id} awal={potret.data} />
        ) : (
          <TungguPotretFormEdit status={status} galat={galat} onCobaLagi={cobaLagi} />
        )}
      </ParentCard>
    </PageContainer>
  );
};

/**
 * Isi form edit. Isian dan pembina awal berasal dari potret detail yang sama (`awal`);
 * dropdown guru hanya menambah pilihan dan tidak pernah menentukan pembina awal.
 */
const IsiEkskulEdit = ({ id, awal }) => {
  const navigate = useNavigate();
  const terpasangRef = useRef(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [statusUnggah, setStatusUnggah] = useState(null);
  const [galatUnggah, setGalatUnggah] = useState(null);
  const [ditolakTanpaPembina, setDitolakTanpaPembina] = useState(false);
  const [ekskulData, setEkskulData] = useState(() => ({
    nama_ekskul: awal.nama_ekskul || "",
    deskripsi: awal.deskripsi || "",
    logo_url: awal.logo_url || "",
    pembinaTerpilih: susunPembinaAwal(awal),
    logo_file: null,
  }));

  useEffect(() => {
    terpasangRef.current = true;
    return () => {
      terpasangRef.current = false;
    };
  }, []);

  const queryClient = useQueryClient();

  const {
    data: pegawaiOptions = LARIK_KOSONG,
    isLoading: isPegawaiLoading,
    isError: isPegawaiError,
  } = useQuery({
    queryKey: ["dropdownGuru"],
    queryFn: async () => {
      const response = await axiosInstance.get("/api/v1/admin-sekolah/dropdown/guru");
      return response.data.data;
    },
  });

  const mutation = useMutation({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationKey: kunciSimpanEdit("ekskul", id),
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

  const kunci = turunkanKunciKirim({ mutasi: mutation, galatUnggah });

  const handleChange = (event) => {
    if (kunci.isianTerkunci) return;
    const { name, value } = event.target;
    setEkskulData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const kirimPerubahan = () => {
    if (kunci.tombolSimpanTerkunci) return;
    if (!ekskulData.pembinaTerpilih.length) {
      setDitolakTanpaPembina(true);
      return;
    }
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
      pembina_ids: idPembinaUntukKirim(ekskulData.pembinaTerpilih),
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
    if (kunci.isianTerkunci) return;
    setEkskulData((prev) => ({
      ...prev,
      pembinaTerpilih: newValue,
    }));
  };

  const handleLogoChange = (e) => {
    if (kunci.isianTerkunci) return;
    const file = e.target.files[0];
    if (!file) {
      setEkskulData((prev) => ({ ...prev, logo_file: null }));
      return;
    }
    const hasil = validasiBerkasLogoEkskul(file);
    if (!hasil.valid) {
      kosongkanBilaDitolak(e.target, hasil);
      setError(hasil.pesan);
      setEkskulData((prev) => ({ ...prev, logo_file: null }));
      return;
    }
    setError("");
    setGalatUnggah((prev) => (prev?.hasilTidakPasti ? prev : null));
    setEkskulData((prev) => ({
      ...prev,
      logo_file: file,
    }));
  };

  return (
    <>
      <Alerts error={error} success={success} />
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
          muatUlangDaftarLayar(queryClient, "ekskul", [["ekskul", id], ["dropdownGuru"]])
        }
        onCobaLagi={kirimPerubahan}
      />
      <EkskulEditForm
        ekskulData={ekskulData}
        pegawaiOptions={gabungkanOpsiPembina(pegawaiOptions, ekskulData.pembinaTerpilih)}
        handleChange={handleChange}
        handleSubmit={handleSubmit}
        handleCancel={handleCancel}
        isLoading={false}
        isSubmitting={kunci.prosesAtauSelesai}
        isianTerkunci={kunci.isianTerkunci}
        disabledSubmit={kunci.terkunciHasilTidakPasti}
        isPegawaiLoading={isPegawaiLoading}
        isPegawaiError={isPegawaiError}
        pembinaWajib={ditolakTanpaPembina && !ekskulData.pembinaTerpilih.length}
        onPembinaChange={handlePembinaChange}
        onLogoChange={handleLogoChange}
      />
    </>
  );
};

IsiEkskulEdit.propTypes = {
  id: PropTypes.string.isRequired,
  awal: PropTypes.object.isRequired,
};

export default EkskulEdit;
