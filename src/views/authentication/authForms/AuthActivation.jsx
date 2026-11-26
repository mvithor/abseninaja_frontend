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
import Alerts from 'src/components/alerts/Alerts';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import CustomTextField from 'src/components/forms/theme-elements/CustomTextField';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import { Visibility, VisibilityOff } from '@mui/icons-material';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  PESAN_GALAT_TAUTAN_AKTIVASI,
  adalahTokenAktivasiValid,
  buatUrlFormAktivasi,
  infoSuksesAktivasi,
  tentukanTampilanAktivasi,
} from './aktivasi';

const fetchActivationForm = async (token) => {
  const response = await axiosInstance.get(buatUrlFormAktivasi(token));
  return response.data;
};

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

  const mutation = useMutation({
    mutationFn: async (payload) => {
      // [FIX] Sama seperti di atas — '/api/v1/aktivasi', bukan '/api/v1/activation'.
      const response = await axiosInstance.post('/api/v1/aktivasi', payload);
      return response.data;
    },
    onSuccess: () => {
      setError('');
    },
    onError: (err) => {
      const msg = err.response?.data?.msg || 'Terjadi kesalahan saat aktivasi akun';
      setError(msg);
    },
  });

  const { data, isLoading, isError, error: queryError } = useQuery({
    queryKey: ['activation-form', token],
    queryFn: () => fetchActivationForm(token),
    enabled: tokenValid && !mutation.isSuccess,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (password.length < 6) {
      setError('Password harus memiliki minimal 6 karakter.');
      return;
    }
    if (password !== confPassword) {
      setError('Konfirmasi password tidak sama.');
      return;
    }

    mutation.mutate({ userId: data?.userId, password, token });
  };

  const tampilan = tentukanTampilanAktivasi({
    isSuccess: mutation.isSuccess,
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
      <Typography fontWeight={700} variant="h4" mb={1}>
        <Alerts error={error} />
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
              backgroundColor: '#973BE0',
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