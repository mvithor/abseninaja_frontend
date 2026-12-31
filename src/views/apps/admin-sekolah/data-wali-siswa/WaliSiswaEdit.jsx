import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { validate as isUUID } from 'uuid';
import { Typography } from '@mui/material';
import AlertOtomatis from 'src/components/alerts/AlertOtomatis';
import CatatanSesudahMuatUlang from 'src/components/alerts/CatatanSesudahMuatUlang';
import PanelHasilTidakPasti from 'src/components/alerts/PanelHasilTidakPasti';
import PageContainer from 'src/components/container/PageContainer';
import ParentCard from 'src/components/shared/ParentCard';
import TungguPotretFormEdit from 'src/components/berkas/TungguPotretFormEdit';
import usePotretFormEdit from 'src/components/berkas/usePotretFormEdit';
import WalisSiswaEditForm from 'src/apps/admin-sekolah/data-wali-siswa/Edit/WaliSiswaEditForm';
import {
  OPSI_MUTASI_WALI,
  bacaGalatSimpanWali,
  bandingkanUbahWali,
  bangunPayloadUbahWali,
  kunciUbahWali,
  normalisasiPotretWali,
  teksPerbandinganUbahWali,
  validasiNamaWali,
} from 'src/apps/admin-sekolah/data-wali-siswa/waliSiswaHelper';
import axiosInstance from 'src/utils/axiosInstance';
import { catatHasilMutasiPadaKunci, useKunciHasilTidakPasti } from 'src/utils/hasilTidakPasti';

const fetchWaliSiswaById = async (id) => {
  if (!id || !isUUID(id)) {
    const err = new Error('Data wali murid tidak ditemukan.');
    err.pesanPengguna = 'Data wali murid tidak ditemukan.';
    throw err;
  }
  const { data } = await axiosInstance.get(`/api/v1/admin-sekolah/wali-siswa/${id}`);
  return normalisasiPotretWali(data?.data);
};

const IsiFormEditWali = ({ id, potretData }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const kunciKirimRef = useRef(false);

  const [waliData, setWaliData] = useState(() => ({ ...potretData }));
  const [galatSimpan, setGalatSimpan] = useState(null);
  const [pesanSukses, setPesanSukses] = useState('');
  const [sudahBerhasil, setSudahBerhasil] = useState(false);
  // Muat ulang membuktikan keadaan server lewat kueri detail yang aktif (`usePotretFormEdit`); isian form tidak
  // ditimpa (potret tetap), jadi hasilnya dibandingkan dengan badan yang dikirim dan ditampilkan terpisah.
  const daftarKunciDetail = useMemo(() => [['wali-siswa', id]], [id]);
  const buatCatatan = useCallback((entri) => ({
    perbandingan: bandingkanUbahWali(entri.konteks?.payload, queryClient.getQueryData(['wali-siswa', id])),
  }), [queryClient, id]);
  const kunciUbah = useKunciHasilTidakPasti(kunciUbahWali(id), { daftarKunciKueri: daftarKunciDetail, buatCatatan });

  useEffect(() => {
    if (!sudahBerhasil) return undefined;
    const timer = setTimeout(() => navigate('/dashboard/admin-sekolah/wali-siswa'), 1500);
    return () => clearTimeout(timer);
  }, [sudahBerhasil, navigate]);

  const mutation = useMutation({
    ...OPSI_MUTASI_WALI,
    mutationKey: ['ubahWaliSiswa', id],
    mutationFn: async (payload) => {
      const response = await axiosInstance.put(`/api/v1/admin-sekolah/wali-siswa/${id}`, payload);
      return response.data;
    },
    onSuccess: (response, _variables, konteks) => {
      catatHasilMutasiPadaKunci({ kunci: kunciUbahWali(id), hasilTidakPasti: false, sesi: konteks?.sesiKunci });
      setGalatSimpan(null);
      setPesanSukses(response?.msg || 'Data wali murid berhasil diperbarui.');
      setSudahBerhasil(true);
      queryClient.invalidateQueries({ queryKey: ['waliSiswa-filter'] });
      queryClient.invalidateQueries({ queryKey: ['wali-siswa', id] });
    },
    onError: (err, variables, konteks) => {
      const info = bacaGalatSimpanWali(err, {
        pesanBawaan: 'Terjadi kesalahan saat memperbarui data wali murid.',
      });
      catatHasilMutasiPadaKunci({
        kunci: kunciUbahWali(id),
        hasilTidakPasti: info.hasilTidakPasti,
        pesan: info.pesan,
        konteks: { payload: variables },
        sesi: konteks?.sesiKunci,
      });
      setGalatSimpan(info.hasilTidakPasti ? null : info);
      setPesanSukses('');
      if (info.hasilTidakPasti) {
        queryClient.invalidateQueries({ queryKey: ['waliSiswa-filter'] });
      }
    },
    onSettled: () => {
      kunciKirimRef.current = false;
    },
  });

  const handleChange = (event) => {
    const { name, value } = event.target;
    setWaliData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (kunciKirimRef.current || mutation.isPending || sudahBerhasil || kunciUbah.terkunci) return;
    const galatNama = validasiNamaWali(waliData.name);
    if (galatNama) {
      setGalatSimpan({ pesan: galatNama, hasilTidakPasti: false });
      setPesanSukses('');
      return;
    }
    kunciKirimRef.current = true;
    kunciUbah.tutupCatatan();
    setGalatSimpan(null);
    setPesanSukses('');
    const payload = bangunPayloadUbahWali(waliData);
    mutation.mutate(payload);
  };

  const handleCancel = () => navigate(-1);

  const keterangan = kunciUbah.catatan ? teksPerbandinganUbahWali(kunciUbah.catatan.perbandingan) : null;

  return (
    <>
      <PanelHasilTidakPasti
        entri={kunciUbah.entri}
        labelDaftar="data wali"
        onMuatUlang={kunciUbah.muatUlang}
        dinonaktifkan={mutation.isPending}
        sx={{ mb: 2 }}
      />
      <CatatanSesudahMuatUlang catatan={kunciUbah.catatan} onTutup={kunciUbah.tutupCatatan} sx={{ mb: 2 }}>
        <Typography variant="body2">{keterangan?.ringkasan}</Typography>
        {keterangan?.rincian.map((teks) => (
          <Typography key={teks} variant="body2">{teks}</Typography>
        ))}
      </CatatanSesudahMuatUlang>
      {galatSimpan && (
        <AlertOtomatis
          severity="error"
          durasi={0}
          tombolTutup
          onTutup={() => setGalatSimpan(null)}
          sx={{ mb: 2 }}
        >
          {galatSimpan.pesan}
        </AlertOtomatis>
      )}
      {pesanSukses && (
        <AlertOtomatis
          severity="success"
          durasi={0}
          onTutup={() => setPesanSukses('')}
          sx={{ mb: 2 }}
        >
          {pesanSukses}
        </AlertOtomatis>
      )}
      <WalisSiswaEditForm
        waliSiswaData={waliData}
        potretSiswaTertaut={potretData}
        handleChange={handleChange}
        handleSubmit={handleSubmit}
        handleCancel={handleCancel}
        isSubmitting={mutation.isPending}
        terkunciHasil={kunciUbah.terkunci}
        sudahBerhasil={sudahBerhasil}
        setWaliSiswaData={setWaliData}
      />
    </>
  );
};

IsiFormEditWali.propTypes = {
  id: PropTypes.string.isRequired,
  potretData: PropTypes.object.isRequired,
};

const WaliSiswaEdit = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  useEffect(() => {
    if (!id) navigate('/dashboard/admin-sekolah/wali-siswa');
  }, [id, navigate]);

  const queryKey = useMemo(() => ['wali-siswa', id], [id]);
  const mutationKey = useMemo(() => ['ubahWaliSiswa', id], [id]);

  const { potret, status, galat, cobaLagi } = usePotretFormEdit({
    id,
    queryKey,
    queryFn: () => fetchWaliSiswaById(id),
    mutationKey,
  });

  return (
    <PageContainer title="Form Edit Wali Murid" description="Form Edit Wali Murid">
      <ParentCard title="Form Edit Wali Murid">
        {status !== 'siap' || !potret ? (
          <TungguPotretFormEdit status={status} galat={galat} onCobaLagi={cobaLagi} />
        ) : (
          <IsiFormEditWali key={`${potret.id}-${potret.versi}`} id={id} potretData={potret.data} />
        )}
      </ParentCard>
    </PageContainer>
  );
};

export default WaliSiswaEdit;
