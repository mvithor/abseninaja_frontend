import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { Alert, Box, Button, Skeleton, Snackbar, Typography } from '@mui/material';
import Grid from '@mui/material/Grid';
import { IconCoin, IconHeartbeat, IconHome, IconMotorbike } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import { masukBertahap } from 'src/components/glass/glassGaya';
import { AKSEN_DIMENSI } from 'src/components/pemetaan-siswa/pemetaanConfig';
import { anakTidakDitemukan, BAGIAN, BAGIAN_KODE, bagianBerikutnya, PESAN_ANAK_TIDAK_DITEMUKAN, pesanGalatWali, ringkasBagian } from 'src/components/wali-data/waliConfig';
import { useAnakTerpilih, useDataAnak } from 'src/components/wali-data/useAnakWali';
import { adaDraf } from 'src/apps/wali/useDraf';
import PemilihAnak from 'src/apps/wali/beranda/PemilihAnak';
import KartuProgres from 'src/apps/wali/beranda/KartuProgres';
import KartuBagian from 'src/apps/wali/beranda/KartuBagian';
import DaftarAnakCard from 'src/apps/wali/beranda/DaftarAnakCard';
import { CatatanPrivasi, InfoEkskul } from 'src/apps/wali/beranda/CatatanBeranda';
import { URL_WALI } from 'src/apps/wali/navWali';

// Jarak antarkartu: 16px di ponsel, 20px di desktop (sama dengan dashboard lain).
const JARAK = { xs: 2, lg: 2.5 };
const IKON = { ekonomi: IconCoin, geografis: IconHome, kesehatan: IconHeartbeat, kendaraan: IconMotorbike };

// Isian data anak (PRD Portal Wali Web): empat bagian. Dulu Beranda; kini halaman sendiri karena Beranda
// menampilkan pemantauan harian (PRD Frontend Mobile Wali §4 Layar 3).
const DataAnakWali = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const userId = useSelector((state) => state.user?.userId ?? null);
  const { list, anak, anakId, setAnakId, isLoading, isError, error, refetch } = useAnakTerpilih();
  const detail = useDataAnak(anakId);
  const [pesan, setPesan] = useState(location.state?.pesan || '');

  // Pesan sukses dari halaman isi dibawa lewat state navigasi; hapus agar tidak muncul lagi saat refresh.
  useEffect(() => {
    if (location.state?.pesan) navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
  }, [location, navigate]);

  const bukaBagian = (kode) => navigate(`${URL_WALI}/isi/${anakId}/${kode}`);
  const data = detail.data;
  const berikut = data ? bagianBerikutnya(data.status) : null;

  return (
    <PageContainer title="Isi Data Anak · Orang Tua / Wali" description="Isi data anak">
      {isLoading ? (
        <Box sx={{ display: 'grid', gap: JARAK, gridTemplateColumns: { xs: '1fr', lg: 'repeat(2, minmax(0, 1fr)) 1fr' } }}>
          <Skeleton variant="rounded" height={260} sx={{ borderRadius: '28px', gridColumn: { lg: '3' }, gridRow: { lg: '1 / span 2' } }} />
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} variant="rounded" height={84} sx={{ borderRadius: '24px' }} />)}
        </Box>
      ) : isError ? (
        <Alert severity="error" action={<Button color="inherit" onClick={() => refetch()}>Coba lagi</Button>}>
          {pesanGalatWali(error, 'Data anak gagal dimuat.')}
        </Alert>
      ) : !anak ? (
        <Alert severity="info">Belum ada anak yang terhubung dengan akun ini. Silakan hubungi pihak sekolah.</Alert>
      ) : (
        <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: JARAK }}>
          <Box sx={masukBertahap(0)}>
            <Typography component="h1" sx={{ fontWeight: 600, fontSize: { xs: 24, lg: 30 }, lineHeight: 1.3, letterSpacing: '-0.02em' }}>
              Isi Data Anak
            </Typography>
            <Typography sx={{ fontSize: 15, color: 'text.secondary', mt: 0.25 }}>
              Mohon lengkapi data berikut agar sekolah dapat mendampingi anak dengan tepat.
            </Typography>
          </Box>

          {/* Ponsel/tablet: pemilih anak berbentuk pil. Desktop: kartu "Daftar anak" di kolom kanan. */}
          {list.length > 1 && (
            <Box sx={{ display: { lg: data ? 'none' : 'block' } }}>
              <PemilihAnak daftar={list} terpilih={anakId} onPilih={setAnakId} />
            </Box>
          )}

          {detail.isError && anakTidakDitemukan(detail.error) ? (
            // Anak baru saja tidak tertaut/aktif (daftar di cache belum tahu): muat ulang daftar.
            <Alert severity="warning" action={<Button color="inherit" onClick={() => refetch()}>Muat ulang</Button>}>
              {PESAN_ANAK_TIDAK_DITEMUKAN}. Anak mungkin sudah tidak terhubung dengan akun ini.
            </Alert>
          ) : detail.isError ? (
            <Alert severity="error" action={<Button color="inherit" onClick={() => detail.refetch()}>Coba lagi</Button>}>
              {pesanGalatWali(detail.error, `Isian ${anak.nama} gagal dimuat.`)}
            </Alert>
          ) : !data ? (
            <Skeleton variant="rounded" height={260} sx={{ borderRadius: '28px' }} />
          ) : (
            <Grid container spacing={JARAK}>
              {/* Kolom kanan di desktop (menempel saat digulir), paling atas di ponsel */}
              <Grid size={{ xs: 12, lg: 4 }} sx={{ order: { xs: 1, lg: 2 } }}>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: JARAK, position: { lg: 'sticky' }, top: { lg: 96 } }}>
                  <KartuProgres
                    nama={anak.nama}
                    kelas={anak.kelas?.nama}
                    nis={anak.nis}
                    lengkap={data.bagian_lengkap}
                    total={data.total_bagian}
                    labelBerikut={berikut ? BAGIAN[berikut].pendek : ''}
                    diperbarui={data.diperbarui_pada}
                    onLanjut={() => berikut && bukaBagian(berikut)}
                  />
                  <Box sx={{ display: { xs: 'none', lg: 'block' }, ...masukBertahap(160) }}>
                    <DaftarAnakCard daftar={list} terpilih={anakId} onPilih={setAnakId} />
                  </Box>
                  <Box sx={{ display: { xs: 'none', lg: 'block' } }}>
                    <CatatanPrivasi />
                  </Box>
                </Box>
              </Grid>

              {/* Kolom kiri di desktop: empat bagian (2×2) + ekskul */}
              <Grid size={{ xs: 12, lg: 8 }} sx={{ order: { xs: 2, lg: 1 } }}>
                <Typography component="h2" sx={{ fontWeight: 600, fontSize: { xs: 19, lg: 22 }, mb: { xs: 1.5, lg: 2 }, px: 0.5, letterSpacing: '-0.01em' }}>
                  Data yang diisi
                </Typography>
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'repeat(2, minmax(0, 1fr))' }, gap: JARAK }}>
                  {BAGIAN_KODE.map((kode, i) => (
                    <KartuBagian
                      key={kode}
                      ikon={IKON[kode]}
                      aksen={AKSEN_DIMENSI[kode]}
                      judul={BAGIAN[kode].judul}
                      tanya={BAGIAN[kode].tanya}
                      ringkas={ringkasBagian(kode, data.data[kode])}
                      // "Perlu diisi" ditentukan dari status, bukan dari data: isian lama yang tidak lolos aturan baru
                      // tetap dikirim server (untuk prefill) tetapi berstatus kosong.
                      lengkap={data.status[kode] === 'lengkap'}
                      perluDiperbarui={data.status[kode] !== 'lengkap' && data.data[kode] != null}
                      adaDraf={adaDraf(userId, anakId, kode)}
                      tunda={120 + i * 70}
                      onBuka={() => bukaBagian(kode)}
                    />
                  ))}
                </Box>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: JARAK, mt: JARAK }}>
                  <InfoEkskul daftar={data.ekskul?.daftar} />
                  <Box sx={{ display: { lg: 'none' } }}>
                    <CatatanPrivasi />
                  </Box>
                </Box>
              </Grid>
            </Grid>
          )}
        </Box>
      )}

      <Snackbar
        open={Boolean(pesan)}
        autoHideDuration={4500}
        onClose={() => setPesan('')}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        message={pesan}
        slotProps={{ content: { sx: { borderRadius: '14px', fontSize: 15, fontWeight: 600 } } }}
      />
    </PageContainer>
  );
};

export default DataAnakWali;
