import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Box, InputAdornment, MenuItem } from "@mui/material";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { IconCalendarEvent } from "@tabler/icons-react";
import Grid from "@mui/material/Grid";
import CustomFormLabel from "src/components/forms/theme-elements/CustomFormLabel";
import SubmitButton from "src/components/button-group/SubmitButton";
import CancelButton from "src/components/button-group/CancelButton";
import CustomOutlinedInput from "src/components/forms/theme-elements/CustomOutlinedInput";
import CustomSelect from "src/components/forms/theme-elements/CustomSelect";
import axiosInstance from "src/utils/axiosInstance";
import PemberitahuanAgenda from "../PemberitahuanAgenda";
import { KATEGORI_HARI, TIPE_HARI_POLA, badanTambahHari } from "../aturanHari.js";
import { muatUlangAngkaDasbor } from 'src/apps/admin-sekolah/kunciAngkaDasbor';

const isAktifOptions = [
    { value: 'true', label: "Aktif" },
    { value: 'false', label: "Nonaktif" },
];

const HariForm = ({ setSuccess, setError }) => {
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const [formState, setFormState] = useState({
        nama_hari: '',
        kategori_hari: '',
        tipe_hari: '',
        deskripsi_hari: '',
        is_aktif: 'true',
    });

    const mutation = useMutation({
        mutationKey: ["tambahHari"],
        mutationFn: async (newHari) => {
            const response = await axiosInstance.post('/api/v1/admin-sekolah/hari', newHari);
            return response.data;
        },
        onSuccess: (data) => {
            setSuccess(data.msg);
            muatUlangAngkaDasbor(queryClient);
            setError("");
            setTimeout(() => navigate("/dashboard/admin-sekolah/hari"), 3000);
        },
        onError: (error) => {
            const errorDetails = error.response?.data?.errors || [];
            const errorMsg = error.response?.data?.msg || "Terjadi kesalahan saat menambahkan data hari";
            if (errorDetails.length > 0) {
                setError(errorDetails.join(", "));
            } else {
                setError(errorMsg);
            }
            setSuccess("");
            setTimeout(() => setError(''), 3000); 
        },
        onSettled: () => {
            setTimeout(() => {
                setError("");
                setSuccess("");
            }, 3000);
        }
    });

    const handleChange = (event) => {
        const { name, value } = event.target;
        setFormState((prevState) => ({ ...prevState, [name]: value }));
    };

    const handleSubmit = (event) => {
        event.preventDefault();
        mutation.mutate(badanTambahHari(formState));
    };

    const handleCancel = () => {
        navigate(-1);
    };

    return (
        <Box component="form" onSubmit={handleSubmit} sx={{ mt: -4 }}>
            <Grid container spacing={2} rowSpacing={1}>
                <Grid size={{ xs: 12 }} sx={{ mt: 4 }}>
                    <PemberitahuanAgenda />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                    <CustomFormLabel htmlFor="nama_hari" sx={{ mt: 1.85 }}>Nama Hari</CustomFormLabel>
                    <CustomOutlinedInput
                        id="nama_hari"
                        name="nama_hari"
                        value={formState.nama_hari}
                        onChange={handleChange}
                        startAdornment={<InputAdornment position="start"><IconCalendarEvent /></InputAdornment>}
                        fullWidth
                        required
                    />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                    <CustomFormLabel htmlFor="kategori_hari" sx={{ mt: 1.85 }}>Kategori Hari</CustomFormLabel>
                    <CustomSelect
                        id="kategori_hari"
                        name="kategori_hari"
                        value={formState.kategori_hari}
                        onChange={handleChange}
                        fullWidth
                        required
                    >
                        <MenuItem value="">Pilih Kategori</MenuItem>
                        {KATEGORI_HARI.map((nilai) => (
                            <MenuItem key={nilai} value={nilai}>
                                {nilai}
                            </MenuItem>
                        ))}
                    </CustomSelect>
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                    <CustomFormLabel htmlFor="tipe_hari" sx={{ mt: 1.85 }}>Tipe Hari</CustomFormLabel>
                    <CustomSelect
                        id="tipe_hari"
                        name="tipe_hari"
                        value={formState.tipe_hari}
                        onChange={handleChange}
                        fullWidth
                        required
                    >
                        <MenuItem value="">Pilih Tipe</MenuItem>
                        {TIPE_HARI_POLA.map((nilai) => (
                            <MenuItem key={nilai} value={nilai}>
                                {nilai}
                            </MenuItem>
                        ))}
                    </CustomSelect>
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                    <CustomFormLabel htmlFor="is_aktif" sx={{ mt: 1.85 }}>Status Aktif</CustomFormLabel>
                    <CustomSelect
                        id="is_aktif"
                        name="is_aktif"
                        value={formState.is_aktif}
                        onChange={handleChange}
                        fullWidth
                        required
                    >
                        <MenuItem value="">Pilih Status</MenuItem>
                        {isAktifOptions.map((option) => (
                            <MenuItem key={option.value} value={option.value}>
                                {option.label}
                            </MenuItem>
                        ))}
                    </CustomSelect>
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                    <CustomFormLabel htmlFor="deskripsi_hari" sx={{ mt: 1.85 }}>Deskripsi Hari</CustomFormLabel>
                    <CustomOutlinedInput
                        id="deskripsi_hari"
                        name="deskripsi_hari"
                        value={formState.deskripsi_hari}
                        onChange={handleChange}
                        multiline
                        rows={3}
                        fullWidth
                    />
                </Grid>
                <Grid item xs={12} display='flex' gap={2}>
                    <SubmitButton isLoading={mutation.isPending}>Simpan</SubmitButton>
                    <CancelButton onClick={handleCancel}>Batal</CancelButton>
                </Grid>
            </Grid>
        </Box>
    );
};

export default HariForm;
