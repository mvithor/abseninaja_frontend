import { useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { validate as isUUID } from 'uuid';
import AlertOtomatis from 'src/components/alerts/AlertOtomatis';
import PageContainer from 'src/components/container/PageContainer';
import ParentCard from 'src/components/shared/ParentCard';
import TungguPotretFormEdit from 'src/components/berkas/TungguPotretFormEdit';
import usePotretFormEdit from 'src/components/berkas/usePotretFormEdit';
import WalisSiswaEditForm from 'src/apps/admin-sekolah/data-wali-siswa/Edit/WaliSiswaEditForm';
import {
  OPSI_MUTASI_WALI,
  bacaGalatSimpanWali,
  bangunPayloadUbahWali,
  normalisasiPotretWali,
} from 'src/apps/admin-sekolah/data-wali-siswa/waliSiswaHelper';
import axiosInstance from 'src/utils/axiosInstance';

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
    onSuccess: (response) => {
      setGalatSimpan(null);
      setPesanSukses(response?.msg || 'Data wali murid berhasil diperbarui.');
      setSudahBerhasil(true);
      queryClient.invalidateQueries({ queryKey: ['waliSiswa-filter'] });
      queryClient.invalidateQueries({ queryKey: ['wali-siswa', id] });
    },
    onError: (err) => {
      const info = bacaGalatSimpanWali(err, {
        pesanBawaan: 'Terjadi kesalahan saat memperbarui data wali murid.',
      });
      setGalatSimpan(info);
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
    if (kunciKirimRef.current || mutation.isPending || sudahBerhasil) return;
    kunciKirimRef.current = true;
    setGalatSimpan(null);
    setPesanSukses('');
    const payload = bangunPayloadUbahWali(waliData);
    mutation.mutate(payload);
  };

  const handleCancel = () => navigate(-1);

  return (
    <>
      {galatSimpan && (
        <AlertOtomatis
          severity={galatSimpan.hasilTidakPasti ? 'warning' : 'error'}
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
