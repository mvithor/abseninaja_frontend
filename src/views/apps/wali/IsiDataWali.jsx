import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useIsMutating } from '@tanstack/react-query';
import {
  Alert, Box, Button, ButtonBase, CircularProgress, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle,
  Skeleton, Snackbar, Typography,
} from '@mui/material';
import Grid from '@mui/material/Grid';
import { IconArrowLeft, IconCheck, IconDeviceFloppy, IconRestore } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import { masukBertahap } from 'src/components/glass/glassGaya';
import { isiBergaris, lavender, permukaanDasborRingan, RADIUS_DASBOR } from 'src/components/glass/gayaDasbor';
import { AKSEN_DIMENSI } from 'src/components/pemetaan-siswa/pemetaanConfig';
import {
  anakTidakDitemukan,
  BAGIAN,
  BAGIAN_KODE,
  bagianBerikutnya,
  dataBerubah,
  isianKosong,
  JEDA_429_DETIK,
  jedaSibuk,
  PESAN_ANAK_TIDAK_DITEMUKAN,
  PESAN_DATA_BERUBAH,
  PESAN_SIBUK,
  pesanGalatWali,
  petaGalatServer,
  statusGalat,
  validasiBagian,
  versiBagian,
} from 'src/components/wali-data/waliConfig';
import { kunciSimpan, useDataAnak, useSimpanBagian } from 'src/components/wali-data/useAnakWali';
import { useDraf } from 'src/apps/wali/useDraf';
import FormEkonomi from 'src/apps/wali/bagian/FormEkonomi';
import FormGeografis from 'src/apps/wali/bagian/FormGeografis';
import FormKesehatan from 'src/apps/wali/bagian/FormKesehatan';
import FormKendaraan from 'src/apps/wali/bagian/FormKendaraan';

const URL_WALI = '/dashboard/wali';
// Kembali/selesai menuju halaman isian data anak (bukan Beranda pemantauan).
const URL_DATA = `${URL_WALI}/data-anak`;
const FORM = { ekonomi: FormEkonomi, geografis: FormGeografis, kesehatan: FormKesehatan, kendaraan: FormKendaraan };

const gulirKe = (field) => {
  const el = document.getElementById(`f-${field}`);
  if (!el) return;
  const kurangiGerak = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: kurangiGerak ? 'auto' : 'smooth', block: 'center' });
};

const IndikatorLangkah = ({ bagian }) => {
  const idx = BAGIAN_KODE.indexOf(bagian);
  return (
    <Box>
      <Box role="progressbar" aria-valuemin={1} aria-valuemax={BAGIAN_KODE.length} aria-valuenow={idx + 1} aria-label={`Bagian ${idx + 1} dari ${BAGIAN_KODE.length}`} sx={{ display: 'flex', gap: 0.75 }}>
        {BAGIAN_KODE.map((k, i) => (
          <Box
            key={k}
            sx={(theme) => ({
              flex: 1,
              height: 10,
              borderRadius: '999px',
              transition: 'background-color .3s',
              ...(i <= idx ? isiBergaris : { bgcolor: lavender(theme.palette.mode, true) }),
            })}
          />
        ))}
      </Box>
      <Typography sx={{ fontSize: 13, color: 'text.secondary', mt: 0.75 }}>Bagian {idx + 1} dari {BAGIAN_KODE.length}</Typography>
    </Box>
  );
};

IndikatorLangkah.propTypes = { bagian: PropTypes.string.isRequired };

// Panel langkah untuk desktop: empat bagian dengan status dari server (`status`, bukan `data`), bagian yang sedang
// diisi disorot. Pindah bagian aman: isian yang belum disimpan tetap ada sebagai draf di perangkat.
const PanelLangkah = ({ bagian, status = {}, onBuka }) => (
  <Box sx={(theme) => ({ ...permukaanDasborRingan(theme), borderRadius: RADIUS_DASBOR, p: 2.5 })}>
    <Typography component="h2" sx={{ fontWeight: 600, fontSize: 18 }}>Langkah pengisian</Typography>
    <Typography sx={{ fontSize: 14, color: 'text.secondary', mt: 0.25, mb: 1.5 }}>
      {BAGIAN_KODE.filter((k) => status[k] === 'lengkap').length} dari {BAGIAN_KODE.length} bagian lengkap
    </Typography>
    <Box component="ol" sx={{ listStyle: 'none', p: 0, m: 0, mx: -1, display: 'grid', gap: 0.5 }}>
      {BAGIAN_KODE.map((k, i) => {
        const aktif = k === bagian;
        const lengkap = status[k] === 'lengkap';
        return (
          <Box component="li" key={k}>
            <ButtonBase
              onClick={() => onBuka(k)}
              aria-current={aktif ? 'step' : undefined}
              sx={(theme) => ({
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-start',
                gap: 1.5,
                p: 1.25,
                borderRadius: '16px',
                textAlign: 'left',
                bgcolor: aktif ? (theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.1)' : '#fff') : 'transparent',
                boxShadow: aktif && theme.palette.mode !== 'dark' ? '0 4px 14px rgba(76,84,180,0.14)' : 'none',
                '&.Mui-focusVisible': { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
              })}
            >
              <Box
                aria-hidden
                sx={(theme) => ({
                  width: 30,
                  height: 30,
                  flexShrink: 0,
                  borderRadius: '50%',
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: 13,
                  fontWeight: 700,
                  ...(lengkap
                    ? { bgcolor: 'success.dark', color: '#fff' }
                    : aktif
                      ? { ...isiBergaris, color: '#fff' }
                      : { bgcolor: lavender(theme.palette.mode, true), color: 'text.secondary' }),
                })}
              >
                {lengkap ? <IconCheck size={16} stroke={3} /> : i + 1}
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography noWrap sx={{ fontWeight: aktif ? 700 : 600, fontSize: 15 }}>{BAGIAN[k].pendek}</Typography>
                <Typography sx={{ fontSize: 13, color: lengkap ? 'success.dark' : 'text.secondary' }}>
                  {aktif ? 'Sedang diisi' : lengkap ? 'Lengkap' : 'Belum lengkap'}
                </Typography>
              </Box>
            </ButtonBase>
          </Box>
        );
      })}
    </Box>
  </Box>
);

PanelLangkah.propTypes = { bagian: PropTypes.string.isRequired, status: PropTypes.object, onBuka: PropTypes.func.isRequired };

const PESAN_ADA_PERUBAHAN = 'Tersimpan. Ada perubahan baru yang belum disimpan.';
const PESAN_MEMUAT_TERBARU = 'Memuat data terbaru…';
const PESAN_MUAT_GAGAL = 'Data terbaru belum dapat diambil. Isian tetap ada di tab ini.';
const PESAN_TIDAK_DIGANTI = 'Isian berubah selagi data dimuat, jadi tidak diganti.';
const abaikan = () => {};

const FormBagian = ({ siswaId, bagian, awal, versiAwal, nama, status, onMuatUlang }) => {
  const navigate = useNavigate();
  const aksen = AKSEN_DIMENSI[bagian];
  const [form, ubah, { versi, dipulihkan, adaPerubahan, masihSama, buangDraf, hapusDraf, tandaiTersimpan }] = useDraf(siswaId, bagian, awal, versiAwal);
  const simpan = useSimpanBagian(siswaId, bagian);
  const sedang = simpan.isPending;
  // Kunci serentak terhadap klik ganda (simpan maupun muat ulang): state baru terbaca sesudah render berikutnya.
  const mengirim = useRef(false);
  const [sibuk, setSibuk] = useState(false);
  const [konflik, setKonflik] = useState('');
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [memuatUlang, setMemuatUlang] = useState(false);
  // Formulir terkunci selagi menyimpan dan selagi mengambil data terbaru: ketikan di jeda itu akan tertimpa.
  const terkunci = sedang || memuatUlang;
  const hidup = useRef(true);
  useEffect(() => {
    hidup.current = true;
    return () => { hidup.current = false; };
  }, []);
  const [dicoba, setDicoba] = useState(false);
  const [galatServer, setGalatServer] = useState({});
  const [toast, setToast] = useState('');
  // Detik tersisa sebelum Simpan aktif lagi setelah 429 (batas 30 simpan per menit per akun).
  const [jeda, setJeda] = useState(0);

  useEffect(() => {
    if (jeda <= 0) return undefined;
    const t = setTimeout(() => setJeda((d) => d - 1), 1000);
    return () => clearTimeout(t);
  }, [jeda]);

  // Tombol Simpan menempel di layar, sedangkan peringatan ada di dalam alur halaman: gulir ke sana supaya terlihat.
  useEffect(() => {
    if (konflik) gulirKe('konflik');
    else if (sibuk) gulirKe('sibuk');
  }, [konflik, sibuk]);

  const galatLokal = validasiBagian(bagian, form);
  // Setelah percobaan simpan pertama, galat diperbarui langsung saat isian diperbaiki.
  const galat = dicoba ? { ...galatServer, ...galatLokal } : {};
  const Form = FORM[bagian];
  const kembali = () => navigate(`${URL_DATA}?anak=${siswaId}`);

  const kirim = () => {
    if (mengirim.current) return;
    setDicoba(true);
    const pertama = Object.keys(galatLokal)[0];
    if (pertama) {
      gulirKe(pertama);
      return;
    }
    setGalatServer({});
    setSibuk(false);
    setKonflik('');
    setToast('');
    mengirim.current = true;
    const dikirim = form;
    simpan.mutate(
      { bagian, nilai: dikirim, versi },
      {
        onSuccess: (res) => {
          // Ada isian yang berubah sesudah dikirim: tetap di halaman ini, drafnya dipertahankan.
          if (!tandaiTersimpan(dikirim, versiBagian(res?.data, bagian))) {
            setToast(PESAN_ADA_PERUBAHAN);
            return;
          }
          const berikut = bagianBerikutnya(res?.data?.status, bagian);
          if (berikut) navigate(`${URL_WALI}/isi/${siswaId}/${berikut}`, { replace: true });
          else navigate(`${URL_DATA}?anak=${siswaId}`, { replace: true, state: { pesan: `Semua data ${nama} sudah lengkap. Terima kasih!` } });
        },
        // Draf sengaja TIDAK dihapus pada galat apa pun, supaya isian tidak hilang.
        onError: (err) => {
          // Anak tidak lagi tertaut / sudah tidak aktif: kembali ke daftar dengan penjelasan.
          // 404 "Bagian data tidak ditemukan" tidak termasuk: wali tetap di form dan melihat toast.
          if (anakTidakDitemukan(err)) {
            navigate(URL_DATA, { replace: true, state: { pesan: PESAN_ANAK_TIDAK_DITEMUKAN } });
            return;
          }
          // Versi basi: tidak ada simpan ulang otomatis; wali memilih memuat data terbaru atau tetap di sini.
          if (dataBerubah(err)) {
            setKonflik(err.response.data?.msg || PESAN_DATA_BERUBAH);
            return;
          }
          if (statusGalat(err) === 503) {
            setSibuk(true);
            setJeda(jedaSibuk(err));
            return;
          }
          if (statusGalat(err) === 429) setJeda(JEDA_429_DETIK);
          const peta = petaGalatServer(err);
          setGalatServer(peta);
          // Field galat yang tidak ada di form (mis. aturan baru di server) tetap diberi tahu lewat toast `msg`.
          const pertama = Object.keys(peta).find((f) => document.getElementById(`f-${f}`));
          if (pertama) gulirKe(pertama);
          else setToast(pesanGalatWali(err, 'Data gagal disimpan. Silakan coba lagi.'));
        },
        onSettled: () => { mengirim.current = false; },
      },
    );
  };

  // Ambil data terbaru lalu ganti isi formulir dengannya (halaman memasang formulir baru). Draf hanya dibuang bila formulir
  // ini masih terpasang dan isinya masih sama dengan saat dikonfirmasi; selain itu draf dan versi dasarnya tidak disentuh.
  const gantiDenganTerbaru = async () => {
    setKonfirmasi(false);
    if (mengirim.current) return;
    mengirim.current = true;
    setMemuatUlang(true);
    setToast('');
    const saatKonfirmasi = form;
    const hasil = await onMuatUlang(() => {
      if (!hidup.current || !masihSama(saatKonfirmasi)) return false;
      hapusDraf();
      return true;
    });
    mengirim.current = false;
    if (hasil === 'diganti') return;
    setMemuatUlang(false);
    setToast(hasil === 'gagal' ? PESAN_MUAT_GAGAL : PESAN_TIDAK_DIGANTI);
  };
  const mintaMuatUlang = () => (adaPerubahan() ? setKonfirmasi(true) : gantiDenganTerbaru());

  const tombolSimpan = (
    <Button
      fullWidth
      variant="contained"
      disabled={terkunci || jeda > 0}
      onClick={kirim}
      startIcon={sedang ? <CircularProgress size={20} color="inherit" /> : <IconDeviceFloppy size={22} />}
      sx={{
        minHeight: 56,
        borderRadius: '999px',
        fontSize: 17,
        fontWeight: 700,
        textTransform: 'none',
        bgcolor: aksen,
        boxShadow: `0 10px 24px ${aksen}55`,
        '&:hover': { bgcolor: aksen, filter: 'brightness(0.92)', boxShadow: `0 12px 28px ${aksen}66` },
      }}
    >
      {sedang ? 'Menyimpan…' : memuatUlang ? PESAN_MEMUAT_TERBARU : jeda > 0 ? `Coba lagi dalam ${jeda} detik` : 'Simpan'}
    </Button>
  );

  return (
    <>
      <Grid container spacing={{ xs: 2.5, lg: 3 }}>
        {/* Kiri (desktop) / satu-satunya kolom (ponsel): judul, form */}
        <Grid size={{ xs: 12, lg: 8 }}>
          <Box sx={{ display: 'grid', gap: 2.5 }}>
            <Box sx={masukBertahap(0)}>
              <ButtonBase
                onClick={kembali}
                sx={(theme) => ({
                  gap: 0.75,
                  minHeight: 44,
                  mb: 2,
                  pl: 1.25,
                  pr: 2,
                  borderRadius: '999px',
                  color: 'text.primary',
                  fontSize: 15,
                  fontWeight: 600,
                  bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.08)' : '#fff',
                  boxShadow: theme.palette.mode === 'dark' ? 'none' : '0 4px 14px rgba(76,84,180,0.12)',
                })}
              >
                <IconArrowLeft size={20} /> Kembali
              </ButtonBase>
              {/* Desktop memakai panel langkah di kanan */}
              <Box sx={{ display: { lg: 'none' } }}>
                <IndikatorLangkah bagian={bagian} />
              </Box>
              <Typography component="h1" sx={{ fontWeight: 600, fontSize: { xs: 24, lg: 30 }, lineHeight: 1.3, mt: { xs: 2, lg: 0.5 }, letterSpacing: '-0.02em' }}>
                {BAGIAN[bagian].judul}
              </Typography>
              <Typography sx={{ fontSize: 15, color: 'text.secondary', mt: 0.5 }}>Untuk {nama}. {BAGIAN[bagian].bantuan}</Typography>
            </Box>

            {dipulihkan && (
              <Alert
                severity="info"
                action={
                  <Button color="inherit" size="small" disabled={terkunci} startIcon={<IconRestore size={16} />} onClick={buangDraf} sx={{ minHeight: 40, fontWeight: 600 }}>
                    Mulai dari awal
                  </Button>
                }
              >
                Isian yang belum disimpan dipulihkan.
              </Alert>
            )}

            {konflik && (
              <Alert id="f-konflik" severity="warning" role="alert">
                {konflik}
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1.5 }}>
                  <Button variant="contained" disableElevation disabled={memuatUlang} onClick={mintaMuatUlang} sx={{ minHeight: 44, fontWeight: 700 }}>
                    Muat ulang data terbaru
                  </Button>
                  <Button color="inherit" disabled={memuatUlang} onClick={() => setKonflik('')} sx={{ minHeight: 44, fontWeight: 600 }}>
                    Tetap di sini
                  </Button>
                </Box>
                {memuatUlang && (
                  <Typography role="status" sx={{ fontSize: 14, fontWeight: 600, mt: 1 }}>{PESAN_MEMUAT_TERBARU}</Typography>
                )}
              </Alert>
            )}

            <Box sx={(theme) => ({ ...permukaanDasborRingan(theme), borderRadius: RADIUS_DASBOR, p: { xs: 2.25, sm: 3, lg: 4 }, ...masukBertahap(80) })}>
              {/* Terkunci: `disabled` untuk isian asli, `inert` untuk slider yang digeser dengan penunjuk. */}
              <Box component="fieldset" disabled={terkunci} inert={terkunci} aria-busy={terkunci} sx={{ border: 0, m: 0, p: 0, minInlineSize: 0, opacity: terkunci ? 0.6 : 1 }}>
                <Form nilai={form} ubah={terkunci ? abaikan : ubah} galat={galat} aksen={aksen} />
              </Box>
            </Box>

            {sibuk && (
              <Alert
                id="f-sibuk"
                severity="warning"
                role="alert"
                action={
                  <Button color="inherit" disabled={sedang || jeda > 0} onClick={kirim} sx={{ minHeight: 40, fontWeight: 700 }}>
                    Coba lagi
                  </Button>
                }
              >
                {PESAN_SIBUK}
              </Alert>
            )}

            {dicoba && Object.keys(galatLokal).length > 0 && (
              <Alert severity="warning">Masih ada pertanyaan yang belum dijawab. Lengkapi yang ditandai merah.</Alert>
            )}
          </Box>
        </Grid>

        {/* Kanan (desktop saja): langkah pengisian + tombol Simpan, menempel saat digulir */}
        <Grid size={{ lg: 4 }} sx={{ display: { xs: 'none', lg: 'block' } }}>
          <Box sx={{ position: 'sticky', top: 96, display: 'grid', gap: 2.5, ...masukBertahap(120) }}>
            <PanelLangkah bagian={bagian} status={status} onBuka={(k) => navigate(`${URL_WALI}/isi/${siswaId}/${k}`)} />
            <Box sx={(theme) => ({ ...permukaanDasborRingan(theme), borderRadius: RADIUS_DASBOR, p: 2.5 })}>
              {tombolSimpan}
              <Typography sx={{ fontSize: 13, color: 'text.secondary', mt: 1.25, textAlign: 'center' }}>
                Isian yang belum disimpan tetap ada selama tab ini terbuka dan akun belum keluar.
              </Typography>
            </Box>
          </Box>
        </Grid>
      </Grid>

      {/* Ponsel/tablet: bilah Simpan menempel di bawah layar */}
      <Box
        sx={(theme) => ({
          display: { lg: 'none' },
          position: 'fixed',
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 10,
          pb: 'calc(env(safe-area-inset-bottom) + 12px)',
          pt: 1.5,
          px: 2,
          bgcolor: theme.palette.mode === 'dark' ? 'rgba(23,28,51,0.97)' : 'rgba(248,249,255,0.97)',
          borderTop: `1px solid ${theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(110,122,170,0.14)'}`,
        })}
      >
        <Box sx={{ maxWidth: 528, mx: 'auto' }}>{tombolSimpan}</Box>
      </Box>

      <Dialog open={konfirmasi} onClose={() => setKonfirmasi(false)} fullWidth maxWidth="xs">
        <DialogTitle>Ganti isian dengan data terbaru?</DialogTitle>
        <DialogContent>
          <DialogContentText>Ketikan yang belum disimpan di formulir ini akan hilang.</DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setKonfirmasi(false)} sx={{ minHeight: 44 }}>Batal</Button>
          <Button variant="contained" disableElevation onClick={gantiDenganTerbaru} sx={{ minHeight: 44, fontWeight: 700 }}>Ganti</Button>
        </DialogActions>
      </Dialog>

      {/* Ponsel: di atas bilah Simpan supaya tidak tertutup. Desktop: posisi bawah biasa. */}
      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={6000}
        onClose={() => setToast('')}
        message={toast}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        sx={{ bottom: { xs: 'calc(env(safe-area-inset-bottom) + 96px) !important', lg: '24px !important' } }}
        slotProps={{ content: { role: 'alert', sx: { borderRadius: '14px', fontSize: 15, fontWeight: 600 } } }}
      />
    </>
  );
};

FormBagian.propTypes = {
  siswaId: PropTypes.string.isRequired,
  bagian: PropTypes.string.isRequired,
  awal: PropTypes.object.isRequired,
  versiAwal: PropTypes.string,
  nama: PropTypes.string.isRequired,
  status: PropTypes.object,
  onMuatUlang: PropTypes.func.isRequired,
};

// Halaman dibuka selagi simpanan bagian ini masih berjalan (mis. keluar lalu masuk lagi): tunggu dulu, supaya formulir
// berangkat dari hasilnya, bukan dari isian lama.
const TungguSimpan = ({ siswaId, bagian, children }) => {
  const berjalan = useIsMutating({ mutationKey: kunciSimpan(siswaId, bagian) }) > 0;
  const [siap, setSiap] = useState(() => !berjalan);
  if (!siap && !berjalan) setSiap(true);
  if (siap) return children;
  return (
    <Box role="status" sx={{ display: 'flex', gap: 2, alignItems: 'center', p: 2 }}>
      <CircularProgress size={24} />
      <Typography sx={{ fontSize: 15 }}>Menunggu simpanan sebelumnya selesai…</Typography>
    </Box>
  );
};

TungguSimpan.propTypes = { siswaId: PropTypes.string.isRequired, bagian: PropTypes.string.isRequired, children: PropTypes.node };

const IsiDataWali = () => {
  const { siswaId, bagian } = useParams();
  const navigate = useNavigate();
  const valid = BAGIAN_KODE.includes(bagian);
  const { data, isLoading, isFetching, isFetchedAfterMount, error, refetch } = useDataAnak(valid ? siswaId : null, { segar: true });
  const tidakDitemukan = anakTidakDitemukan(error);
  // Naik setiap kali wali memilih memuat data terbaru: formulir dipasang ulang dari data itu.
  const [muatan, setMuatan] = useState(0);
  // Sesudah formulir pernah tampil, penyegaran di latar tidak menggantinya dengan kerangka.
  const kunciHalaman = `${siswaId}-${bagian}`;
  const [tampil, setTampil] = useState('');
  const memuat = isLoading || (tampil !== kunciHalaman && isFetching && !isFetchedAfterMount);
  if (!memuat && data && tampil !== kunciHalaman) setTampil(kunciHalaman);

  if (!valid) return <Navigate to={URL_DATA} replace />;

  const muatUlang = async (bolehGanti) => {
    const hasil = await refetch();
    if (hasil.isError) return 'gagal';
    if (!bolehGanti()) return 'dipertahankan';
    setMuatan((n) => n + 1);
    return 'diganti';
  };

  return (
    <PageContainer title={`${BAGIAN[bagian].judul} · Orang Tua / Wali`} description="Isi data anak">
      {memuat ? (
        <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 2 }}>
          <Skeleton variant="rounded" height={110} sx={{ borderRadius: '24px' }} />
          {[0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={160} sx={{ borderRadius: '28px' }} />)}
        </Box>
      ) : tidakDitemukan ? (
        <Alert severity="warning" action={<Button color="inherit" onClick={() => navigate(URL_DATA, { replace: true })}>Kembali</Button>}>
          {PESAN_ANAK_TIDAK_DITEMUKAN}. Anak mungkin sudah tidak terhubung dengan akun ini.
        </Alert>
      ) : !data ? (
        // Penyegaran yang gagal tidak mengganti formulir yang sudah tampil: galat hanya bila belum ada data.
        <Alert severity="error" action={<Button color="inherit" onClick={() => refetch()}>Coba lagi</Button>}>
          {pesanGalatWali(error, 'Data anak gagal dimuat.')}
        </Alert>
      ) : (
        <TungguSimpan key={kunciHalaman} siswaId={siswaId} bagian={bagian}>
          <FormBagian
            key={muatan}
            siswaId={siswaId}
            bagian={bagian}
            nama={data.siswa.nama.split(' ')[0]}
            awal={data.data[bagian] || isianKosong(bagian)}
            versiAwal={versiBagian(data, bagian)}
            status={data.status}
            onMuatUlang={muatUlang}
          />
        </TungguSimpan>
      )}
    </PageContainer>
  );
};

export default IsiDataWali;
