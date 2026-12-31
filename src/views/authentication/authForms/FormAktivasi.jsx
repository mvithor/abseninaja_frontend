import { useEffect, useState } from 'react';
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
import AlertOtomatis from 'src/components/alerts/AlertOtomatis';
import CustomTextField from 'src/components/forms/theme-elements/CustomTextField';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import { Visibility, VisibilityOff } from '@mui/icons-material';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  KETERANGAN_SANDI_BARU,
  PESAN_GALAT_JARINGAN_AKTIVASI,
  PESAN_GALAT_TAUTAN_AKTIVASI,
  opsiKueriFormAktivasi,
  opsiMutasiAktivasi,
  prosesKirimAktivasi,
  tentukanTampilanAktivasi,
} from './aktivasi';

/**
 * Seluruh hidup kredensial aktivasi ada di komponen ini: kueri validasi (kunci memuat token, data memuat email), isian
 * sandi, dan mutasi kirim. Induk (`AuthActivation`) melepasnya begitu aktivasi berhasil, sehingga layar sukses tidak
 * memiliki pengamat berkunci token, state sandi, atau variabel mutasi. `onBerhasil` dipanggil sekali: sesudah POST sukses
 * atau bila tautan ternyata sudah pernah dipakai.
 */
const FormAktivasi = ({ token, tokenValid, title, subtext, onBerhasil }) => {
  const [password, setPassword] = useState('');
  const [confPassword, setConfPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const mutation = useMutation(opsiMutasiAktivasi({
    klien: axiosInstance,
    onBerhasil: () => onBerhasil(),
    onGalat: setError,
  }));

  const { data, isLoading, isError, error: queryError, refetch, isFetching } = useQuery(
    opsiKueriFormAktivasi({ klien: axiosInstance, token, aktif: true }),
  );

  const sudahAktif = Boolean(data?.is_activated);
  // Tautan yang sudah dipakai: tampil sebagai sukses oleh induk, dan formulir (beserta kuerinya) dilepas.
  useEffect(() => {
    if (sudahAktif) onBerhasil();
  }, [sudahAktif, onBerhasil]);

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
    isSuccess: false,
    tokenValid,
    isActivated: false,
    isLoading,
    isError,
    adaData: Boolean(data),
  });

  // Tautan yang sudah dipakai: induk segera menggantinya dengan layar sukses; jangan sempat menampilkan formulir.
  if (sudahAktif) return null;

  if (tampilan === 'memuat') {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="200px">
        <CircularProgress />
      </Box>
    );
  }

  if (tampilan === 'galat_tautan' || tampilan === 'galat') {
    const jaringan = tampilan === 'galat' && queryError?.jaringan === true;
    let pesanGalat = PESAN_GALAT_TAUTAN_AKTIVASI;
    if (jaringan) pesanGalat = PESAN_GALAT_JARINGAN_AKTIVASI;
    else if (tampilan === 'galat') pesanGalat = queryError?.response?.data?.msg || PESAN_GALAT_TAUTAN_AKTIVASI;
    return (
      <>
        <Typography fontWeight={700} variant="h4" mb={2}>{title}</Typography>
        <Alert
          severity="error"
          role="alert"
          action={jaringan ? (
            <Button color="inherit" size="small" onClick={() => refetch()} disabled={isFetching}>Coba lagi</Button>
          ) : null}
        >
          {pesanGalat}
        </Alert>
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
                  <IconButton
                    aria-label={showPassword ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
                    onClick={() => setShowPassword((s) => !s)}
                    onMouseDown={(e) => e.preventDefault()}
                    edge="end"
                  >
                    {showPassword ? <Visibility aria-hidden="true" /> : <VisibilityOff aria-hidden="true" />}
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

export default FormAktivasi;
