import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import Grid from '@mui/material/Grid';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  IconButton,
  InputAdornment,
  MenuItem,
} from '@mui/material';
import { IconUser, IconMail, IconLock, IconIdBadge2 } from '@tabler/icons-react';
import { Visibility, VisibilityOff } from '@mui/icons-material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LocalizationProvider, DatePicker } from '@mui/x-date-pickers';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import AlertOtomatis from 'src/components/alerts/AlertOtomatis';
import SubmitButton from 'src/components/button-group/SubmitButton';
import CancelButton from 'src/components/button-group/CancelButton';
import CustomOutlinedInput from 'src/components/forms/theme-elements/CustomOutlinedInput';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import axiosInstance from 'src/utils/axiosInstance';
import {
  KEADAAN_AWAL_FORM_TAMBAH_SISWA,
  OPSI_MUTASI_TAMBAH_SISWA,
  bacaGalatTambahSiswa,
  bangunPayloadTambahSiswa,
} from './tambahSiswaHelper';

const DAFTAR_KOSONG = [];

const TambahSiswaForm = ({ setSuccess, setError }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const kunciKirimRef = useRef(false);

  const [showPassword, setShowPassword] = useState(false);
  const [sudahBerhasil, setSudahBerhasil] = useState(false);
  const [galatSimpan, setGalatSimpan] = useState(null);
  const [formState, setFormState] = useState(() => ({ ...KEADAAN_AWAL_FORM_TAMBAH_SISWA }));

  useEffect(() => {
    if (!sudahBerhasil) return undefined;
    const timer = setTimeout(() => navigate('/dashboard/admin-sekolah/siswa'), 2000);
    return () => clearTimeout(timer);
  }, [sudahBerhasil, navigate]);

  const { data: kelasOptions = DAFTAR_KOSONG, isError: kelasError } = useQuery({
    queryKey: ['kelasOptions'],
    queryFn: async () => {
      const response = await axiosInstance.get('/api/v1/admin-sekolah/dropdown/kelas');
      return Array.isArray(response.data?.data) ? response.data.data : [];
    },
    refetchOnWindowFocus: false,
  });

  const mutation = useMutation({
    ...OPSI_MUTASI_TAMBAH_SISWA,
    mutationKey: ['tambahSiswa'],
    mutationFn: async (newSiswa) => {
      const response = await axiosInstance.post('/api/v1/admin-sekolah/siswa', newSiswa);
      return response.data;
    },
    onSuccess: (data) => {
      setGalatSimpan(null);
      setError?.('');
      setSuccess?.(data?.msg || 'Data murid berhasil ditambahkan.');
      setSudahBerhasil(true);
      queryClient.invalidateQueries({ queryKey: ['siswa-paged'] });
    },
    onError: (err) => {
      const info = bacaGalatTambahSiswa(err);
      setGalatSimpan(info);
      setError?.('');
      setSuccess?.('');
      if (info.hasilTidakPasti) {
        queryClient.invalidateQueries({ queryKey: ['siswa-paged'] });
      }
    },
    onSettled: () => {
      kunciKirimRef.current = false;
    },
  });

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormState((prevState) => ({
      ...prevState,
      [name]: value ?? '',
    }));
  };

  const handleDateChange = (date) => {
    setFormState((prevState) => ({
      ...prevState,
      tanggal_lahir: date || null,
    }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (kunciKirimRef.current || mutation.isPending || sudahBerhasil) return;
    kunciKirimRef.current = true;
    setGalatSimpan(null);
    setError?.('');
    setSuccess?.('');
    mutation.mutate(bangunPayloadTambahSiswa(formState));
  };

  const handleCancel = () => {
    navigate(-1);
  };

  if (kelasError) {
    return <div>Terjadi kesalahan saat memuat daftar kelas.</div>;
  }

  const terkunci = Boolean(mutation.isPending || sudahBerhasil);

  return (
    <Box component="form" onSubmit={handleSubmit} sx={{ mt: -4 }}>
      {galatSimpan && (
        <AlertOtomatis
          severity={galatSimpan.hasilTidakPasti ? 'warning' : 'error'}
          durasi={0}
          tombolTutup
          onTutup={() => setGalatSimpan(null)}
          sx={{ mt: 4, mb: 1 }}
        >
          {galatSimpan.pesan}
        </AlertOtomatis>
      )}
      <Grid container spacing={2} rowSpacing={1}>
        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="name" sx={{ mt: 1.85 }}>Nama Murid</CustomFormLabel>
          <CustomOutlinedInput
            id="name"
            name="name"
            value={formState.name ?? ''}
            onChange={handleChange}
            startAdornment={<InputAdornment position="start"><IconUser /></InputAdornment>}
            fullWidth
            required
            disabled={terkunci}
          />
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="email" sx={{ mt: 1.85 }}>Email</CustomFormLabel>
          <CustomOutlinedInput
            id="email"
            name="email"
            value={formState.email ?? ''}
            onChange={handleChange}
            startAdornment={<InputAdornment position="start"><IconMail /></InputAdornment>}
            fullWidth
            required
            disabled={terkunci}
          />
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="password" sx={{ mt: 1.85 }}>Password</CustomFormLabel>
          <CustomOutlinedInput
            id="password"
            name="password"
            value={formState.password ?? ''}
            onChange={handleChange}
            required
            fullWidth
            disabled={terkunci}
            type={showPassword ? 'text' : 'password'}
            startAdornment={<InputAdornment position="start"><IconLock /></InputAdornment>}
            endAdornment={(
              <InputAdornment position="end">
                <IconButton
                  onClick={() => setShowPassword(!showPassword)}
                  onMouseDown={(e) => e.preventDefault()}
                  disabled={terkunci}
                >
                  {showPassword ? <Visibility /> : <VisibilityOff />}
                </IconButton>
              </InputAdornment>
            )}
          />
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="kelas_id" sx={{ mt: 1.85 }}>Kelas</CustomFormLabel>
          <CustomSelect
            id="kelas_id"
            name="kelas_id"
            value={formState.kelas_id ?? ''}
            onChange={handleChange}
            fullWidth
            required
            disabled={terkunci}
            displayEmpty
            inputProps={{ 'aria-label': 'Pilih Kelas' }}
            MenuProps={{
              anchorOrigin: {
                vertical: 'bottom',
                horizontal: 'left',
              },
              transformOrigin: {
                vertical: 'top',
                horizontal: 'left',
              },
              PaperProps: {
                style: {
                  maxHeight: 300,
                  overflowY: 'auto',
                },
              },
            }}
          >
            <MenuItem value="" disabled>
              Pilih Kelas
            </MenuItem>
            {kelasOptions.map((kelasOption) => (
              <MenuItem key={kelasOption.id} value={kelasOption.id}>
                {kelasOption.nama_kelas}
              </MenuItem>
            ))}
          </CustomSelect>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="nis" sx={{ mt: 1.85 }}>NISN</CustomFormLabel>
          <CustomOutlinedInput
            id="nis"
            name="nis"
            value={formState.nis ?? ''}
            onChange={handleChange}
            startAdornment={<InputAdornment position="start"><IconIdBadge2 /></InputAdornment>}
            fullWidth
            disabled={terkunci}
          />
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="tanggal_lahir" sx={{ mt: 1.85 }}>Tanggal Lahir</CustomFormLabel>
          <LocalizationProvider dateAdapter={AdapterDateFns}>
            <DatePicker
              value={formState.tanggal_lahir || null}
              onChange={handleDateChange}
              disabled={terkunci}
              slotProps={{
                textField: {
                  fullWidth: true,
                  size: 'medium',
                  InputProps: {
                    sx: {
                      height: '46px',
                      paddingHorizontal: 0,
                    },
                  },
                },
              }}
            />
          </LocalizationProvider>
        </Grid>
      </Grid>
      <Box sx={{ display: 'flex', justifyContent: 'flex-start', gap: 2, mt: 4 }}>
        <SubmitButton isLoading={terkunci}>Simpan</SubmitButton>
        <CancelButton onClick={handleCancel}>Batal</CancelButton>
      </Box>
    </Box>
  );
};

TambahSiswaForm.propTypes = {
  setSuccess: PropTypes.func,
  setError: PropTypes.func,
};

export default TambahSiswaForm;
