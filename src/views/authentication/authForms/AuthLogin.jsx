import { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react';
import {
  Box,
  Typography,
  FormGroup,
  FormControlLabel,
  Button,
  InputAdornment,
  IconButton,
  CircularProgress,
} from '@mui/material';
import { useDispatch, useSelector } from 'react-redux';
import { useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import Alerts from 'src/components/alerts/Alerts';
import { useNavigate, useLocation } from 'react-router-dom';
import CustomCheckbox from 'src/components/forms/theme-elements/CustomCheckbox';
import CustomTextField from 'src/components/forms/theme-elements/CustomTextField';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import { Visibility, VisibilityOff, MailOutline, LockOutlined } from '@mui/icons-material';
import { setUser, clearUser } from 'src/store/apps/user/userSlice';
import { sesiDariResponsLogin } from 'src/apps/auth/sesiLogin';
import { siapkanSesiPemantauan } from 'src/components/wali-mobile/apiMobile';
import { potretSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { ambilDeviceId } from 'src/utils/deviceId';
import { PESAN_LOGIN, pesanDariGalatLogin, pesanTanpaPortal, tiketGantiSandiDariGalat } from './pesanLogin';
import { PESAN_SANDI } from 'src/apps/auth/sandi';
import { penyimpanKunciHasilTidakPasti } from 'src/utils/hasilTidakPasti';
import { identitasSesi } from 'src/utils/penjagaSesi';
import { bolehKosongkanSesiBerakhir, hapusPenandaSesiBerakhir } from 'src/utils/penandaSesiBerakhir';

// Hanya dibutuhkan pada login pertama guru mandiri, jadi tidak ikut bundel halaman login.
const FormGantiSandiAwal = lazy(() => import('src/apps/auth/FormGantiSandiAwal'));
// Petunjuk akun dummy: hanya dev, dimuat lewat import() dinamis di dalam cabang DEV. `import.meta.env.DEV` false saat build,
// jadi modul dummy dan daftar akun beserta kata sandinya tidak ikut bundel produksi (penjaga: bundelPublik.test.js).
// Petunjuk bersifat opsional: bila impor gagal (modul diganti saat HMR atau permintaan modul gagal), petunjuk dilewati dan
// form login tetap tampil, tidak sampai ke ErrorBoundary akar.
const TanpaPetunjuk = () => null;
const DummyAkunHint = import.meta.env.DEV
  ? lazy(() => import('src/mocks/dummy/DummyAkunHint').catch(() => ({ default: TanpaPetunjuk })))
  : null;
// Tombol "Masuk sebagai": hanya build demo (`VITE_DEMO=1`), alur masuknya sama dengan form di bawah.
const TombolDemo = import.meta.env.VITE_DEMO === '1' ? lazy(() => import('src/demo/TombolDemo')) : null;

const AuthLogin = ({ title, subtitle, subtext }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // Stabil per browser (bukan per render login), lihat src/utils/deviceId.js.
  const [deviceId] = useState(ambilDeviceId);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lupaSandi, setLupaSandi] = useState(false);
  // Tiket sekali pakai dari server saat sandi awal wajib diganti. Sengaja state lokal: tidak masuk Redux persist atau URL.
  const [tiketGanti, setTiketGanti] = useState(null);
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const queryClient = useQueryClient();

  // Sisa sesi di memori (cache kueri dan mutasi, kunci hasil belum pasti beserta nama di dalamnya) ikut dikosongkan.
  const user = useSelector((state) => state.user);
  const identitasSekarangRef = useRef(null);
  // Pindah ke portal ditunda; bila halaman sudah ditinggalkan lebih dulu, penundaannya dibatalkan.
  const pewaktuPindahRef = useRef(null);
  useEffect(() => () => clearTimeout(pewaktuPindahRef.current), []);
  identitasSekarangRef.current = identitasSesi(user);
  const kosongkanSesi = useCallback(() => {
    queryClient.clear();
    penyimpanKunciHasilTidakPasti.bersihkan();
    dispatch(clearUser());
  }, [dispatch, queryClient]);

  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    if (searchParams.get('expired')) {
      setError(PESAN_LOGIN.SESI_BERAKHIR);
      // Hanya sesi yang dikeluarkan paksa yang dikosongkan; sesi baru milik tab lain yang direhidrasi sesudah muat ulang tidak.
      if (bolehKosongkanSesiBerakhir(identitasSekarangRef.current)) kosongkanSesi();
      hapusPenandaSesiBerakhir();
      const timer = setTimeout(() => navigate('/login'), 5000);
      return () => clearTimeout(timer);
    }
  }, [location.search, kosongkanSesi, navigate]);

  const handleLogin = (e) => {
    e.preventDefault();
    return prosesMasuk(email, password);
  };

  // `tujuan`: halaman awal selain beranda portal (hanya dipakai tombol demo).
  const prosesMasuk = async (email, password, tujuan) => {
    if (isSubmitting) return;
    setError('');
    setSuccess('');

    // Form memakai noValidate, jadi atribut `required` tidak dicek browser.
    // Cek di sini agar tidak mengirim request yang pasti ditolak backend.
    if (!email.trim() || !password) {
      setError(PESAN_LOGIN.WAJIB_DIISI);
      return;
    }

    setIsSubmitting(true);
    const potret = potretSesiMobile();
    try {
      const response = await axiosInstance.post('/api/v1/login', {
        email: email.trim(),
        password,
        deviceId,
      });
      const { role, portal, user: sesi } = sesiDariResponsLogin(response.data, deviceId);
      if (!portal) {
        setError(pesanTanpaPortal(role));
        kosongkanSesi();
        setIsSubmitting(false);
        return;
      }

      // Pengguna lain bisa masuk di tab yang sama tanpa logout: cache akun sebelumnya tidak boleh terpakai.
      queryClient.clear();
      penyimpanKunciHasilTidakPasti.bersihkan();
      dispatch(setUser(sesi));
      // Orang tua: aktifkan juga sesi API mobile untuk fitur pemantauan (PRD Frontend Mobile Wali §7.1). Berjalan di latar:
      // API mobile yang lambat atau menolak tidak menahan form, dan keadaannya tampil di portal wali.
      void siapkanSesiPemantauan(role, { email, password }, { potret });

      setSuccess('Login berhasil! Mengarahkan...');
      pewaktuPindahRef.current = setTimeout(() => navigate(tujuan || portal.path), 2000);
    } catch (error) {
      kosongkanSesi();
      setIsSubmitting(false);
      // Sandi awal belum diganti: server tidak menerbitkan sesi, hanya tiket untuk form ganti sandi.
      const tiket = tiketGantiSandiDariGalat(error);
      if (tiket) {
        setPassword('');
        setTiketGanti(tiket);
        return;
      }
      setError(pesanDariGalatLogin(error));
    }
  };

  const kembaliKeMasuk = ({ pesanSukses = '', pesanGalat = '' } = {}) => {
    setTiketGanti(null);
    setPassword('');
    setSuccess(pesanSukses);
    setError(pesanGalat);
  };

  if (tiketGanti) {
    return (
      <Suspense
        fallback={
          <Box display="flex" justifyContent="center" alignItems="center" minHeight="200px">
            <CircularProgress />
          </Box>
        }
      >
        <FormGantiSandiAwal
          tiket={tiketGanti}
          onSelesai={() => kembaliKeMasuk({ pesanSukses: PESAN_SANDI.SUKSES_AWAL })}
          onTiketHabis={(pesan) => kembaliKeMasuk({ pesanGalat: pesan })}
          onBatal={() => kembaliKeMasuk()}
        />
      </Suspense>
    );
  }

  return (
    <>
      <Typography variant="h4" fontWeight={700} sx={{ mb: 0.5, letterSpacing: '-0.02em' }}>
        {title}
      </Typography>
      {subtext ? (
        <Typography sx={{ color: 'text.secondary', mb: 3 }}>{subtext}</Typography>
      ) : null}

      {(error || success) && <Alerts error={error} success={success} />}

      {import.meta.env.VITE_DEMO === '1' && TombolDemo && (
        <Suspense fallback={null}>
          <TombolDemo
            sibuk={isSubmitting}
            onPilih={(emailDemo, awal) => {
              setEmail(emailDemo);
              void prosesMasuk(emailDemo, 'demo', awal);
            }}
          />
        </Suspense>
      )}

      {import.meta.env.DEV && import.meta.env.VITE_DEMO !== '1' && DummyAkunHint && (
        <Suspense fallback={null}>
          <DummyAkunHint
            onPilih={(akun) => {
              setEmail(akun.email);
              setPassword(akun.password);
            }}
          />
        </Suspense>
      )}

      <Box component="form" onSubmit={handleLogin} noValidate>
        <CustomFormLabel htmlFor="email" sx={{ mt: 0 }}>
          Email
        </CustomFormLabel>
        <CustomTextField
          id="email"
          name="email"
          type="email"
          variant="outlined"
          placeholder="nama@sekolah.sch.id"
          fullWidth
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="email"
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <MailOutline fontSize="small" sx={{ color: 'text.secondary' }} />
              </InputAdornment>
            ),
          }}
        />

        <CustomFormLabel htmlFor="password">Password</CustomFormLabel>
        <CustomTextField
          id="password"
          name="password"
          type={showPassword ? 'text' : 'password'}
          variant="outlined"
          placeholder="Masukkan password"
          fullWidth
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          autoComplete="current-password"
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <LockOutlined fontSize="small" sx={{ color: 'text.secondary' }} />
              </InputAdornment>
            ),
            endAdornment: (
              <InputAdornment position="end">
                <IconButton
                  onClick={() => setShowPassword((show) => !show)}
                  onMouseDown={(e) => e.preventDefault()}
                  edge="end"
                  aria-label="toggle password visibility"
                >
                  {showPassword ? <Visibility /> : <VisibilityOff />}
                </IconButton>
              </InputAdornment>
            ),
          }}
        />

        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 1 }}>
          <FormGroup sx={{ my: 1 }}>
            <FormControlLabel
              control={<CustomCheckbox defaultChecked />}
              label="Ingat perangkat ini"
            />
          </FormGroup>
          {/* Hanya petunjuk: sandi diatur ulang oleh admin, tanpa form dan tanpa panggilan API. */}
          <Button type="button" variant="text" size="small" aria-expanded={lupaSandi} onClick={() => setLupaSandi((v) => !v)}>
            Lupa sandi?
          </Button>
        </Box>
        {lupaSandi && (
          <Typography role="status" variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>
            Hubungi admin sekolah untuk mengatur ulang sandi
          </Typography>
        )}

        <Button
          type="submit"
          variant="contained"
          size="large"
          fullWidth
          disableElevation
          disabled={isSubmitting}
          sx={{
            py: 1.4,
            borderRadius: 2,
            fontWeight: 600,
            fontSize: 16,
            color: '#fff', background: 'linear-gradient(135deg, #5E5CE6 0%, #2F327D 100%)',
            boxShadow: '0 12px 24px -12px rgba(94, 92, 230, 0.6)',
            '&:hover': {
              background: 'linear-gradient(135deg, #4B49CF 0%, #2A2C6E 100%)',
            },
          }}
        >
          Masuk
        </Button>
      </Box>
      {subtitle}
    </>
  );
};

export default AuthLogin;