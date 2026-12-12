import { useState } from 'react';
import {
  Alert,
  Box,
  Typography,
  Button,
  Stack,
  InputAdornment,
  IconButton,
  CircularProgress,
} from '@mui/material';
import axiosInstance from 'src/utils/axiosInstance';
import useMetaHalaman from 'src/utils/useMetaHalaman';
import AlertOtomatis from 'src/components/alerts/AlertOtomatis';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import CustomTextField from 'src/components/forms/theme-elements/CustomTextField';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import { Visibility, VisibilityOff } from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  KETERANGAN_SANDI_BARU,
  KUNCI_KUERI_FORM_AKTIVASI,
  META_AKTIVASI,
  PESAN_GALAT_TAUTAN_AKTIVASI,
  adalahTokenAktivasiValid,
  infoSuksesAktivasi,
  opsiKueriFormAktivasi,
  opsiMutasiAktivasi,
  prosesKirimAktivasi,
  tentukanTampilanAktivasi,
} from './aktivasi';

const AuthActivation = ({ title, subtext }) => {
  const { token } = useParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const tokenValid = adalahTokenAktivasiValid(token);
  const infoSukses = infoSuksesAktivasi(pathname);
  const [password, setPassword] = useState('');
  const [confPassword, setConfPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  // Keberhasilan disimpan lokal: variabel dan hasil mutasi di-reset sesudah selesai, jadi `mutation.isSuccess` tidak dipakai.
  const [berhasil, setBerhasil] = useState(false);
  const queryClient = useQueryClient();

  // Tautan memuat token: tanpa Referer dan tanpa indeks selama halaman aktif.
  useMetaHalaman(META_AKTIVASI);

  const mutation = useMutation(opsiMutasiAktivasi({
    klien: axiosInstance,
    onBerhasil: () => {
      setError('');
      setPassword('');
      setConfPassword('');
      setBerhasil(true);
      // Token dan email hasil validasi tidak perlu lagi; buang dari cache TanStack sekarang, bukan menunggu halaman dilepas.
      queryClient.removeQueries({ queryKey: [KUNCI_KUERI_FORM_AKTIVASI, token], exact: true });
    },
    onGalat: setError,
  }));

  const { data, isLoading, isError, error: queryError } = useQuery(
    opsiKueriFormAktivasi({ klien: axiosInstance, token, aktif: !berhasil }),
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    if (mutation.isPending) return;
    setError('');
    prosesKirimAktivasi({
      password,
      confPassword,
      userId: data?.userId,
      token,
      isPending: mutation.isPending,
      onGalat: setError,
      // Sesudah selesai (berhasil atau gagal), token dan sandi di variabel mutasi dibuang.
      onKirim: (payload) => mutation.mutate(payload, { onSettled: () => mutation.reset() }),
    });
  };

  const tampilan = tentukanTampilanAktivasi({
    isSuccess: berhasil,
    tokenValid,
    isActivated: Boolean(data?.is_activated),
    isLoading,
    isError,
    adaData: Boolean(data),
  });

  if (tampilan === 'sukses') {
    return (
      <>
        <Typography fontWeight={700} variant="h4" mb={2}>{title}</Typography>
        <Alert severity="success" sx={{ mb: 2 }}>
          {infoSukses.pesan}
        </Alert>
        {infoSukses.tampilkanTombolWeb && (
          <Button
            variant="outlined"
            onClick={() => navigate('/login')}
          >
            Masuk ke web
          </Button>
        )}
      </>
    );
  }

  if (tampilan === 'memuat') {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="200px">
        <CircularProgress />
      </Box>
    );
  }

  if (tampilan === 'galat_tautan' || tampilan === 'galat') {
    const pesanGalat = tampilan === 'galat_tautan'
      ? PESAN_GALAT_TAUTAN_AKTIVASI
      : (queryError?.response?.data?.msg || PESAN_GALAT_TAUTAN_AKTIVASI);
    return (
      <>
        <Typography fontWeight={700} variant="h4" mb={2}>{title}</Typography>
        <Alert severity="error">{pesanGalat}</Alert>
      </>
    );
  }

  return (
    <>
      {error && (
        <AlertOtomatis
          severity="error"
          durasi={0}
          tombolTutup
          onTutup={() => setError('')}
          sx={{ mb: 2 }}
        >
          {error}
        </AlertOtomatis>
      )}
      <Typography fontWeight={700} variant="h4" mb={1}>
        {title}
      </Typography>
      {subtext}
      <Stack>
        <Box component="form" onSubmit={handleSubmit} noValidate sx={{ mt: 2 }}>
          <CustomFormLabel>Email</CustomFormLabel>
          <CustomTextField value={data?.email || ''} fullWidth disabled />

          <CustomFormLabel htmlFor="password">Password Baru</CustomFormLabel>
          <CustomTextField
            id="password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            variant="outlined"
            fullWidth
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            InputProps={{
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton onClick={() => setShowPassword((s) => !s)} onMouseDown={(e) => e.preventDefault()} edge="end">
                    {showPassword ? <Visibility /> : <VisibilityOff />}
                  </IconButton>
                </InputAdornment>
              ),
            }}
          />
          <Typography variant="caption" color="textSecondary" sx={{ mt: 0.5, display: 'block' }}>
            {KETERANGAN_SANDI_BARU}
          </Typography>

          <CustomFormLabel htmlFor="confPassword">Konfirmasi Password</CustomFormLabel>
          <CustomTextField
            id="confPassword"
            name="confPassword"
            type={showPassword ? 'text' : 'password'}
            variant="outlined"
            fullWidth
            value={confPassword}
            onChange={(e) => setConfPassword(e.target.value)}
            required
          />

          <Button
            type="submit"
            variant="contained"
            size="large"
            fullWidth
            disabled={mutation.isPending}
            sx={{
              mt: 3,
              color: '#fff', backgroundColor: '#973BE0',
              '&:hover': { backgroundColor: '#2A85FF' },
            }}
          >
            {mutation.isPending ? 'Menyimpan...' : 'Aktivasi Akun'}
          </Button>
        </Box>
      </Stack>
    </>
  );
};

export default AuthActivation;