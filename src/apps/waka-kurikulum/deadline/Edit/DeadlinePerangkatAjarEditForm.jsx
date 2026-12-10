import { useMemo } from 'react';
import Grid from '@mui/material/Grid';
import { Alert, Box, CircularProgress, InputAdornment } from '@mui/material';
import { IconCalendar, IconFileText, IconNotes } from '@tabler/icons-react';
import SubmitButton from 'src/components/button-group/SubmitButton';
import CancelButton from 'src/components/button-group/CancelButton';
import PemilihTanggal from 'src/components/forms/pemilih/PemilihTanggal';
import PemilihJam from 'src/components/forms/pemilih/PemilihJam';
import { hmKeTanggal, jamKeHM } from 'src/components/forms/pemilih/formatPemilih';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomOutlinedInput from 'src/components/forms/theme-elements/CustomOutlinedInput';
import { labelSemester } from 'src/components/perangkat-ajar/useSemesterTerpilih';

// Semester & jenis tidak bisa diubah (satu jenis = satu deadline per semester); hapus lalu buat baru bila keliru.
const DeadlinePerangkatAjarEditForm = ({
  deadlineData,
  handleChange,
  handleDateChange,
  handleSubmit,
  handleCancel,
  isLoading,
  isSubmitting,
  sudahLewat,
  bacaSaja = false,
}) => {
  // Hook dipanggil sebelum return dini. Referensi Date stabil antar render selama jamnya sama.
  const jamDeadline = useMemo(() => hmKeTanggal(deadlineData?.jam_deadline || ''), [deadlineData?.jam_deadline]);

  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" height="40px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box component="form" onSubmit={handleSubmit} sx={{ mt: -4 }}>
      {bacaSaja && (
        <Alert severity="info" sx={{ mt: 4 }}>
          Semester ini sudah diarsipkan. Tenggatnya tidak bisa diubah lagi.
        </Alert>
      )}
      {!bacaSaja && sudahLewat && (
        <Alert severity="warning" sx={{ mt: 4 }}>
          Tenggat ini sudah lewat dan unggahan sedang terkunci. Memundurkan tenggat akan membuka kembali unggahan,
          dan penanda &quot;Terlambat&quot; akan dihitung ulang oleh sistem.
        </Alert>
      )}
      <Grid container spacing={2} rowSpacing={1}>
        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="semester" sx={{ mt: 1.85 }}>Semester Ajaran</CustomFormLabel>
          <CustomOutlinedInput
            id="semester"
            value={labelSemester(deadlineData.semester_ajaran)}
            startAdornment={<InputAdornment position="start"><IconCalendar /></InputAdornment>}
            fullWidth
            disabled
          />
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="jenis" sx={{ mt: 1.85 }}>Jenis Perangkat Ajar</CustomFormLabel>
          <CustomOutlinedInput
            id="jenis"
            value={deadlineData.jenis?.label || '-'}
            startAdornment={<InputAdornment position="start"><IconFileText /></InputAdornment>}
            fullWidth
            disabled
          />
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="tanggal_deadline" sx={{ mt: 1.85 }}>Tanggal Tenggat</CustomFormLabel>
          <PemilihTanggal
            id="tanggal_deadline"
            name="tanggal_deadline"
            value={deadlineData.tanggal_deadline}
            onChange={handleDateChange}
            required
          />
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="jam_deadline" sx={{ mt: 1.85 }}>Jam Tenggat (waktu sekolah)</CustomFormLabel>
          <PemilihJam
            id="jam_deadline"
            name="jam_deadline"
            value={jamDeadline}
            onChange={(jam) => handleChange({ target: { name: 'jam_deadline', value: jamKeHM(jam) ?? '' } })}
            required
          />
        </Grid>

        <Grid size={{ xs: 12 }}>
          <CustomFormLabel htmlFor="keterangan" sx={{ mt: 1.85 }}>Keterangan (Opsional)</CustomFormLabel>
          <CustomOutlinedInput
            id="keterangan"
            name="keterangan"
            value={deadlineData.keterangan || ''}
            onChange={handleChange}
            startAdornment={<InputAdornment position="start"><IconNotes /></InputAdornment>}
            fullWidth
            multiline
            minRows={2}
            inputProps={{ maxLength: 1000 }}
          />
        </Grid>
      </Grid>

      <Box sx={{ display: 'flex', justifyContent: 'flex-start', gap: 2, mt: 4 }}>
        {!bacaSaja && <SubmitButton isLoading={isSubmitting}>Simpan</SubmitButton>}
        <CancelButton onClick={handleCancel}>Batal</CancelButton>
      </Box>
    </Box>
  );
};

export default DeadlinePerangkatAjarEditForm;
