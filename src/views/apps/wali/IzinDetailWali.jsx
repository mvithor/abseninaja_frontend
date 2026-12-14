import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useParams } from 'react-router-dom';
import { Alert, AlertTitle, Box, Button, Skeleton, Typography } from '@mui/material';
import PageContainer from 'src/components/container/PageContainer';
import { formatWaktu } from 'src/components/wali-mobile/mobileConfig';
import { nadaStatusIzin, rentangIzin } from 'src/apps/wali/izin/dataIzin';
import { useRincianIzin } from 'src/apps/wali/izin/useIzinServer';
import { ChipStatus, JudulHalaman, KartuWali } from 'src/apps/wali/pantau/komponen';
import { URL_WALI } from 'src/apps/wali/navWali';

const JARAK = { xs: 2, lg: 2.5 };

const Butir = ({ label, children }) => (
  <Box>
    <Typography component="dt" sx={{ fontSize: 12.5, color: 'text.secondary' }}>{label}</Typography>
    <Typography component="dd" sx={{ m: 0, mt: 0.25, fontSize: 15, fontWeight: 600, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{children}</Typography>
  </Box>
);
Butir.propTypes = { label: PropTypes.node, children: PropTypes.node };

export const IsiRincianIzin = ({ query, timeZone }) => {
  if (query.isPending) return <Skeleton variant="rounded" height={240} aria-label="Memuat rincian pengajuan" />;
  const tertutup = query.isError && [403, 404].includes(query.error?.response?.status);
  if (query.isError && (!query.data || tertutup)) {
    return tertutup ? (
      <Alert severity="info" sx={{ borderRadius: '12px' }}>Rincian pengajuan ini tidak tersedia.</Alert>
    ) : (
      <Alert severity="error" sx={{ borderRadius: '12px' }} action={<Button color="inherit" onClick={() => query.refetch()}>Coba lagi</Button>}>
        Rincian pengajuan gagal dimuat.
      </Alert>
    );
  }
  const z = query.data;
  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, flexWrap: 'wrap' }}>
        <Typography component="h2" sx={{ fontSize: 20, fontWeight: 700 }}>{z.jenis}</Typography>
        <ChipStatus besar nada={nadaStatusIzin(z.status)}>{z.status}</ChipStatus>
      </Box>
      {z.status === 'Ditolak' && (
        <Alert severity="error" sx={{ borderRadius: '12px' }}>
          <AlertTitle>Alasan sekolah menolak</AlertTitle>
          <Box sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            {z.catatanAdmin || 'Sekolah tidak menuliskan alasan. Silakan hubungi pihak sekolah.'}
          </Box>
        </Alert>
      )}
      <Box component="dl" sx={{ m: 0, display: 'grid', gap: 1.5 }}>
        {z.kategori && <Butir label="Keperluan">{z.kategori}</Butir>}
        <Butir label="Tanggal">{rentangIzin(z.mulai, z.selesai)}</Butir>
        {z.diajukanAt && <Butir label="Diajukan">{formatWaktu(z.diajukanAt, timeZone)}</Butir>}
        <Butir label="Keterangan pengajuan">{z.alasan || 'Tidak diisi.'}</Butir>
        <Butir label="Lampiran">{z.adaLampiran ? 'Ada lampiran' : 'Tanpa lampiran'}</Butir>
      </Box>
    </Box>
  );
};
IsiRincianIzin.propTypes = { query: PropTypes.object.isRequired, timeZone: PropTypes.string };

const IzinDetailWali = () => {
  const { siswaId, izinId } = useParams();
  const timeZone = useSelector((state) => state.user?.timezone_sekolah);
  const q = useRincianIzin(siswaId, izinId);
  return (
    <PageContainer title="Rincian Izin · Orang Tua / Wali" description="Rincian pengajuan izin atau sakit">
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: JARAK, maxWidth: { lg: 820 }, mx: { lg: 'auto' }, width: '100%' }}>
        <JudulHalaman judul="Rincian pengajuan" kembali={`${URL_WALI}/izin?anak=${encodeURIComponent(siswaId)}`} />
        <KartuWali tunda={60}>
          <IsiRincianIzin query={q} timeZone={timeZone} />
        </KartuWali>
      </Box>
    </PageContainer>
  );
};

export default IzinDetailWali;
