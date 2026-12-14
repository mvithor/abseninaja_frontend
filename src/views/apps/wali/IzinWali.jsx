import { useEffect, useState } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import { Box, Button, IconButton, Snackbar, Tooltip, Typography } from '@mui/material';
import Grid from '@mui/material/Grid';
import { IconMailOff, IconPlus, IconX } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import { formatTanggal, formatWaktu, nadaKehadiran } from 'src/components/wali-mobile/mobileConfig';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { useRekapIzin, useRiwayatIzin } from 'src/components/wali-mobile/useMobileWali';
import { ChipStatus, JudulHalaman, KartuSesiPantau, KartuWali, KeadaanPantau, KotakAngka } from 'src/apps/wali/pantau/komponen';
import { bacaIzinLokal, hapusIzinLokal } from 'src/apps/wali/pantau/izinLokal';
import RiwayatPengajuan from 'src/apps/wali/izin/RiwayatPengajuan';
import { URL_WALI } from 'src/apps/wali/navWali';

const JARAK = { xs: 2, lg: 2.5 };

const TombolAjukan = () => (
  <Button component={RouterLink} to={`${URL_WALI}/izin/ajukan`} variant="contained" disableElevation startIcon={<IconPlus size={20} />} sx={{ minHeight: 48, px: 2.5, borderRadius: '999px', fontWeight: 700, background: 'linear-gradient(135deg, #7C7AF5, #5E5CE6)', boxShadow: '0 8px 18px rgba(94,92,230,0.3)', '&:hover': { color: '#fff' } }}>
    Ajukan izin / sakit
  </Button>
);

const Rekap = () => {
  const q = useRekapIzin();
  return (
    <KeadaanPantau query={q} kosong={(d) => !d?.data?.length} pesanKosong="Belum ada data perizinan." bingkai judul="Rekap semester ini" tinggi={180}>
      {(d) => (
        <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: JARAK }}>
          {d.data.map((a, i) => (
            <KartuWali key={a.id} judul={a.nama} subjudul={`${a.kelas?.nama || 'Belum ada kelas'} · Semester ${a.semester?.semester || '-'} ${a.semester?.tahun_ajaran || ''}`} tunda={60 + i * 60}>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 1 }}>
                <KotakAngka label="Sakit" nilai={a.rekap_perizinan?.sakit ?? 0} nada="ungu" sub="hari" />
                <KotakAngka label="Izin" nilai={a.rekap_perizinan?.izin?.total ?? 0} nada="info" sub="hari" />
              </Box>
              <Box component="dl" sx={{ m: 0, mt: 1.5, display: 'grid', gridTemplateColumns: '1fr auto', rowGap: 0.5, fontSize: 14 }}>
                {[
                  ['Urusan keluarga', a.rekap_perizinan?.izin?.urusan_keluarga],
                  ['Dispensasi', a.rekap_perizinan?.izin?.dispensasi],
                  ['Lainnya', a.rekap_perizinan?.izin?.lainnya],
                ].map(([l, v]) => (
                  <Box key={l} sx={{ display: 'contents' }}>
                    <Typography component="dt" sx={{ fontSize: 14, color: 'text.secondary' }}>{l}</Typography>
                    <Typography component="dd" sx={{ m: 0, fontSize: 14, fontWeight: 700, textAlign: 'right' }}>{v ?? 0}</Typography>
                  </Box>
                ))}
              </Box>
            </KartuWali>
          ))}
        </Box>
      )}
    </KeadaanPantau>
  );
};

const Terkirim = () => {
  const { timeZone, userId } = useSesiMobile();
  const [daftar, setDaftar] = useState(() => bacaIzinLokal(userId));
  if (!daftar.length) return null;
  return (
    <KartuWali judul="Menunggu persetujuan" subjudul="Dikirim dari perangkat ini. Setelah disetujui sekolah, izin muncul di riwayat." tunda={80}>
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1 }}>
        {daftar.map((z) => (
          <Box component="li" key={z.id} sx={(theme) => ({ display: 'flex', alignItems: 'center', gap: 1.25, p: 1.25, borderRadius: '16px', bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.05)' : '#fff' })}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography sx={{ fontWeight: 700, fontSize: 15 }}>
                {z.jenis || 'Izin'} · {z.nama_anak || 'Anak'}
              </Typography>
              <Typography sx={{ fontSize: 13.5, color: 'text.secondary' }}>
                {formatTanggal(z.tanggal_mulai)}
                {z.tanggal_selesai && z.tanggal_selesai !== z.tanggal_mulai ? ` – ${formatTanggal(z.tanggal_selesai)}` : ''} · dikirim {formatWaktu(z.dikirim_pada, timeZone)}
              </Typography>
            </Box>
            <ChipStatus nada="peringatan">Menunggu</ChipStatus>
            <Tooltip title="Sembunyikan dari daftar ini">
              <IconButton aria-label="Sembunyikan pengajuan" size="small" onClick={() => { hapusIzinLokal(userId, z.id); setDaftar(bacaIzinLokal(userId)); }}>
                <IconX size={18} />
              </IconButton>
            </Tooltip>
          </Box>
        ))}
      </Box>
    </KartuWali>
  );
};

const Riwayat = () => {
  const q = useRiwayatIzin();
  return (
    <KartuWali judul="Riwayat izin disetujui" subjudul="Semester ini, tanggal terlama dulu" tunda={140}>
      <KeadaanPantau query={q} kosong={(d) => !d?.data?.length} pesanKosong="Belum ada izin atau sakit yang disetujui semester ini." ikonKosong={IconMailOff} tinggi={240}>
        {(d) => (
          <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {d.data.map((r, i) => (
              <Box component="li" key={`${r.tanggal}-${i}`} sx={(theme) => ({ display: 'flex', alignItems: 'center', gap: 1.5, py: 1.25, borderBottom: '1px solid', borderColor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(110,122,170,0.12)', '&:last-of-type': { borderBottom: 0 } })}>
                <Box sx={{ flex: 1 }}>
                  <Typography sx={{ fontWeight: 600, fontSize: 15 }}>{formatTanggal(r.tanggal, { hari: true })}</Typography>
                  {r.kategori_izin && <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>{r.kategori_izin}</Typography>}
                </Box>
                <ChipStatus nada={nadaKehadiran(r.jenis_izin)}>{r.jenis_izin}</ChipStatus>
              </Box>
            ))}
          </Box>
        )}
      </KeadaanPantau>
    </KartuWali>
  );
};

const IzinWali = () => {
  const { status, pesan } = useSesiMobile();
  const location = useLocation();
  const navigate = useNavigate();
  const [toast, setToast] = useState(location.state?.pesan || '');
  const qRekap = useRekapIzin();
  const bolehAjukan = qRekap.isSuccess;

  useEffect(() => {
    if (location.state?.pesan) navigate({ pathname: location.pathname, search: location.search }, { replace: true, state: null });
  }, [location, navigate]);

  return (
    <PageContainer title="Izin & Sakit · Orang Tua / Wali" description="Perizinan anak">
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: JARAK }}>
        <JudulHalaman judul="Izin & Sakit" sub="Ajukan izin atau sakit untuk anak, lalu pantau rekapnya." aksi={status === 'aktif' && bolehAjukan ? <TombolAjukan /> : null} />
        {status !== 'aktif' ? (
          <KartuSesiPantau sesi={status} pesan={pesan} />
        ) : (
          <Grid container spacing={JARAK}>
            <Grid size={{ xs: 12, lg: 5 }}>
              <Rekap />
            </Grid>
            <Grid size={{ xs: 12, lg: 7 }} sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: JARAK, alignContent: 'start' }}>
              <RiwayatPengajuan cadangan={bolehAjukan ? <><Terkirim /><Riwayat /></> : null} />
            </Grid>
          </Grid>
        )}
      </Box>
      <Snackbar open={Boolean(toast)} autoHideDuration={4500} onClose={() => setToast('')} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }} message={toast} sx={{ bottom: { xs: 96, lg: 24 } }} slotProps={{ content: { sx: { borderRadius: '14px', fontSize: 15, fontWeight: 600 } } }} />
    </PageContainer>
  );
};

export default IzinWali;
