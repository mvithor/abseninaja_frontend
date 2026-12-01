import { useState } from 'react';
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Box,
  Typography,
  Select,
  MenuItem,
  FormControl,
  FormHelperText,
  Skeleton,
} from '@mui/material';
import Grid from '@mui/material/Grid';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import SubmitButton from 'src/components/button-group/SubmitButton';
import CancelButton from 'src/components/button-group/CancelButton';
import Alerts from 'src/components/alerts/Alerts';
import axiosInstance from 'src/utils/axiosInstance';

const fetchStatusPendaftaran = async () => {
  const response = await axiosInstance.get('/api/v1/super-admin/pendaftaran/status');
  return response.data;
};

const PendaftaranEditForm = ({ id, awal }) => {
  const navigate = useNavigate();
  const [status_id, setStatus_id] = useState(awal.status_id || '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const { data: statusOptions = [], isLoading: isLoadingStatus } = useQuery({
    queryKey: ['statusPendaftaran'],
    queryFn: fetchStatusPendaftaran,
  });

  const isValidStatus = statusOptions.some((opt) => opt.id === Number(status_id));

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!isValidStatus) return;
    setIsSubmitting(true);
    try {
      const response = await axiosInstance.put(`/api/v1/super-admin/pendaftaran/${id}`, {
        status_id: Number(status_id),
      });
      setSuccess(response.data.msg);
      setError('');
      setTimeout(() => navigate('/dashboard/super-admin/pendaftaran-sekolah'), 3000);
    } catch (err) {
      setError(err.response?.data?.msg || 'Terjadi kesalahan saat memperbarui data');
    }
    setIsSubmitting(false);
  };

  return (
    <Box component="form" onSubmit={onSubmit}>
      <Alerts error={error} success={success} />
      <Typography variant="h6" gutterBottom>Informasi Sekolah</Typography>

      <Grid container spacing={2} rowSpacing={1} sx={{ mb: 4 }}>
        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel>Nama Sekolah</CustomFormLabel>
          <Typography variant="body1" sx={{ pt: 1, fontWeight: 500 }}>
            {awal.nama || '—'}
          </Typography>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel>NPSN</CustomFormLabel>
          <Typography variant="body1" sx={{ pt: 1, fontWeight: 500 }}>
            {awal.npsn || '—'}
          </Typography>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel>Nama Admin</CustomFormLabel>
          <Typography variant="body1" sx={{ pt: 1, fontWeight: 500 }}>
            {awal.nama_admin || '—'}
          </Typography>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel>Zona Waktu</CustomFormLabel>
          <Typography variant="body1" sx={{ pt: 1, fontWeight: 500 }}>
            {awal.timezone_sekolah || '—'}
          </Typography>
        </Grid>
      </Grid>

      <Typography variant="h6" gutterBottom>Ubah Status Pendaftaran</Typography>

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="status_id">Status</CustomFormLabel>

          <FormControl fullWidth>
            {isLoadingStatus ? (
              <Skeleton variant="rounded" height={56} />
            ) : (
              <Select
                id="status_id"
                name="status_id"
                value={status_id}
                onChange={(e) => setStatus_id(e.target.value)}
                displayEmpty
                required
              >
                <MenuItem value="" disabled>
                  Pilih status...
                </MenuItem>
                {statusOptions.map((opt) => (
                  <MenuItem key={opt.id} value={opt.id}>
                    {opt.status_pendaftaran}
                  </MenuItem>
                ))}
              </Select>
            )}
            <FormHelperText>
              Status saat ini:{' '}
              {statusOptions.find((o) => o.id === awal.status_id)
                ?.status_pendaftaran || '—'}
            </FormHelperText>
          </FormControl>
        </Grid>
      </Grid>

      <Box sx={{ display: 'flex', justifyContent: 'flex-start', gap: 2, mt: 4 }}>
        <SubmitButton
          type="submit"
          disabled={isSubmitting || isLoadingStatus || !isValidStatus}
        >
          {isSubmitting ? 'Menyimpan...' : 'Simpan'}
        </SubmitButton>
        <CancelButton onClick={() => navigate(-1)} />
      </Box>
    </Box>
  );
};

PendaftaranEditForm.propTypes = {
  id: PropTypes.string.isRequired,
  awal: PropTypes.object.isRequired,
};

export default PendaftaranEditForm;