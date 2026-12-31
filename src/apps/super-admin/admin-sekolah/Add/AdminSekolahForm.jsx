import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  FormHelperText,
  InputAdornment,
  IconButton,
  CircularProgress
} from '@mui/material';
import { IconUser, IconMail, IconLock } from '@tabler/icons-react';
import { Visibility, VisibilityOff } from '@mui/icons-material';
import { useMutation } from '@tanstack/react-query';
import Grid from "@mui/material/Grid";
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomOutlinedInput from 'src/components/forms/theme-elements/CustomOutlinedInput';
import SubmitButton from 'src/components/button-group/SubmitButton';
import CancelButton from 'src/components/button-group/CancelButton';
import axiosInstance from 'src/utils/axiosInstance';
import {
  KETERANGAN_SANDI,
  ekstrakPesanGalatAdminSekolah,
  prosesKirimAdminSekolah,
  tombolTerkunciAdminSekolah,
} from './validasiAdminSekolah';

const AdminSekolahForm = ({ setSuccess, setError, nama_admin, email, sekolah_id, isLoading }) => {
    const [formState, setFormState] = useState({
        password: '',
    });
    const [passwordError, setPasswordError] = useState('');
    const navigate = useNavigate();
    const [showPassword, setShowPassword] = useState(false);

    const mutation = useMutation({
        mutationKey: ['adminSekolah'],
        mutationFn: async (newAdmin) => {
            const response = await axiosInstance.post(`/api/v1/super-admin/approved/admin-sekolah`, newAdmin);
            return response.data;
        },
        onSuccess: (data) => {
            setSuccess(data?.message || data?.msg || 'Admin sekolah berhasil ditambahkan.');
            setError('');
            setPasswordError('');
            setFormState({
                password: '',
            });
        },
        onError: (error) => {
            setError(ekstrakPesanGalatAdminSekolah(error));
            setSuccess('');
        },
    });

    useEffect(() => {
        if (!mutation.isSuccess) return undefined;
        const timer = setTimeout(
            () => navigate('/dashboard/super-admin/manajemen-sekolah/admin-sekolah'),
            3000,
        );
        return () => clearTimeout(timer);
    }, [mutation.isSuccess, navigate]);

    const tombolTerkunci = tombolTerkunciAdminSekolah({
        isPending: mutation.isPending,
        isSuccess: mutation.isSuccess,
    });

    const handleChange = (event) => {
        const { name, value } = event.target;
        setFormState((prevState) => ({
          ...prevState,
          [name]: value,
        }));
        if (name === 'password' && passwordError) {
          setPasswordError('');
        }
      };

    const handleSubmit = (event) => {
        event.preventDefault();
        prosesKirimAdminSekolah({
            password: formState.password,
            sekolahId: sekolah_id,
            isPending: mutation.isPending,
            isSuccess: mutation.isSuccess,
            onGalatSandi: (pesanSandi) => {
                setPasswordError(pesanSandi);
                setError(pesanSandi);
                setSuccess('');
            },
            onKirim: (newAdminData) => {
                setPasswordError('');
                setError('');
                mutation.mutate(newAdminData);
            },
        });
    };
    
    
    const handleCancel = () => {
        navigate(-1);
    };

    if (isLoading) {
        return (
            <Box display="flex" justifyContent="center" alignItems="center" height="40px">
                <CircularProgress />
            </Box>
        );
    }


    return (
        <Box component="form" onSubmit={handleSubmit} sx={{ mt: -2 }}>
            <Grid container spacing={2} rowSpacing={1}>
            {/* Field Nama Admin */}
            <Grid size={{ xs: 12 }}>
                <Box display="flex" alignItems="center">
                    <CustomFormLabel htmlFor="nama_admin" sx={{ mt: 1.85 }}>
                        Nama Admin
                    </CustomFormLabel>
                </Box>
                <CustomOutlinedInput
                    id="nama_admin"
                    name="nama_admin"
                    value={nama_admin} 
                    readOnly 
                    startAdornment={<InputAdornment position="start"><IconUser /></InputAdornment>}
                    fullWidth
                />
            </Grid>
            {/* Field Email */}
            <Grid size={{ xs: 12 }}>
                <Box display="flex" alignItems="center">
                    <CustomFormLabel htmlFor="email" sx={{ mt: 1.85 }}>
                        Email
                    </CustomFormLabel>
                </Box>
                <CustomOutlinedInput
                    id="email"
                    name="email"
                    value={email} 
                    readOnly 
                    startAdornment={<InputAdornment position="start"><IconMail /></InputAdornment>}
                    fullWidth
                />
            </Grid>
            {/* Field Password */}
            <Grid size={{ xs: 12 }}>
                <Box display="flex" alignItems="center">
                    <CustomFormLabel htmlFor="password" sx={{ mt: 1.85 }}>
                        Password Admin
                    </CustomFormLabel>
                </Box>
                <CustomOutlinedInput
                    type={showPassword ? "text" : "password"}
                    startAdornment={<InputAdornment position="start"><IconLock /></InputAdornment>}
                    endAdornment={
                        <InputAdornment position="end">
                            <IconButton
                                onClick={() => setShowPassword(!showPassword)}
                                onMouseDown={(e) => e.preventDefault()}
                            >
                                {showPassword ? <Visibility /> : <VisibilityOff />}
                            </IconButton>
                        </InputAdornment>
                    }
                    id="password"
                    name="password"
                    value={formState.password}
                    onChange={handleChange}
                    placeholder="Masukkan Password"
                    error={Boolean(passwordError)}
                    disabled={tombolTerkunci}
                    aria-describedby="password-helper-text"
                    fullWidth
                    required
                />
                <FormHelperText id="password-helper-text" error={Boolean(passwordError)}>
                    {passwordError || KETERANGAN_SANDI}
                </FormHelperText>
            </Grid>
            </Grid>
            <Box sx={{ display: 'flex', justifyContent: 'flex-start', gap: 2, mt: 4 }}>
                <SubmitButton isLoading={tombolTerkunci}>Simpan</SubmitButton>
                <CancelButton onClick={handleCancel} />
            </Box>
        </Box>
    );
};

export default AdminSekolahForm;