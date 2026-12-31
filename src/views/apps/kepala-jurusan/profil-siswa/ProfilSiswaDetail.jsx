import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Box, CircularProgress, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import Alerts from 'src/components/alerts/Alerts';
import PageContainer from 'src/components/container/PageContainer';
import ProfilSiswaDetailContent from 'src/apps/kepala-jurusan/profil-siswa/Detail/ProfilSiswaDetailContent';
import { exportProfilSiswaPdf } from 'src/views/apps/kepala-jurusan/profil-siswa/profilSiswaExportApi';

// [ASUMSI ROUTE] param :siswaId, sesuai handleLihatDetail di ProfilSiswaList.jsx
const fetchProfilSiswaDetail = async (siswaId) => {
  const res = await axiosInstance.get(`/api/v1/kepala-jurusan/profile-siswa/${siswaId}`);
  return res.data?.data ?? null;
};

const ProfilSiswaDetail = () => {
  const { siswaId } = useParams();

  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const [exportSuccess, setExportSuccess] = useState('');
  // Halaman dilepas: timer pesan dibatalkan dan hasil ekspor yang tiba kemudian tidak menyentuh state lagi.
  const terpasang = useRef(true);
  const pewaktuPesan = useRef(null);
  useEffect(() => {
    terpasang.current = true;
    return () => {
      terpasang.current = false;
      clearTimeout(pewaktuPesan.current);
    };
  }, []);
  // Pesan sukses atau galat hilang sendiri; satu timer aktif, dan timer lama diganti saat pesan baru muncul.
  const tampilkanPesan = (setPesan, teks, ms) => {
    if (!terpasang.current) return;
    clearTimeout(pewaktuPesan.current);
    setPesan(teks);
    pewaktuPesan.current = setTimeout(() => { if (terpasang.current) setPesan(''); }, ms);
  };

  const { data, isLoading, isError } = useQuery({
    queryKey: ['profil-siswa-detail', siswaId],
    queryFn: () => fetchProfilSiswaDetail(siswaId),
    enabled: !!siswaId,
  });

  const handleCetak = async () => {
    if (exporting) return;
    setExporting(true);
    setExportError('');
    setExportSuccess('');
    try {
      await exportProfilSiswaPdf(siswaId, { namaSiswa: data?.header?.nama });
      tampilkanPesan(setExportSuccess, 'PDF Profil Kesiapan Kerja berhasil diunduh.', 2500);
    } catch (err) {
      tampilkanPesan(setExportError, err?.message || 'Gagal membuat dokumen, coba lagi.', 4000);
    } finally {
      if (terpasang.current) setExporting(false);
    }
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (isError || !data) {
    return (
      <Box sx={{ py: 8, textAlign: 'center' }}>
        <Typography color="error">Gagal memuat profil murid, atau murid tidak ditemukan.</Typography>
      </Box>
    );
  }

  return (
    <PageContainer title={`Profil ${data.header.nama}`} description="Detail Profil Kesiapan PKL">
      <Alerts error={exportError} success={exportSuccess} />
      <ProfilSiswaDetailContent
        data={data}
        onCetak={handleCetak}
        exporting={exporting}
      />
    </PageContainer>
  );
};

export default ProfilSiswaDetail;