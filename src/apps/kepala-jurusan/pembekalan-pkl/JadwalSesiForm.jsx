import PropTypes from 'prop-types';
import { useId } from 'react';
import { Box, Typography, TextField, MenuItem, useTheme } from '@mui/material';
import { IconCalendarEvent } from '@tabler/icons-react';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import PemilihTanggal from 'src/components/forms/pemilih/PemilihTanggal';
import PemilihJam from 'src/components/forms/pemilih/PemilihJam';
import { hmKeTanggal, ymdKeTanggal } from 'src/components/forms/pemilih/formatPemilih';
import { jamDariPemilih, tanggalDariPemilih } from './nilaiPemilihJadwal';

const SESI_OPTIONS = ['Sesi 1', 'Sesi 2', 'Sesi 3', 'Sesi Gabungan'];

// Form jadwal & sesi pembekalan untuk satu grup profil. Nilai dipegang
// parent (controlled) dan dikirim balik via onChange(field, value).
const JadwalSesiForm = ({ jadwal, sesi, lokasi, onChange, disabled }) => {
  const theme = useTheme();
  const idDasar = useId();
  const j = jadwal || {};

  const setJadwal = (field, value) => onChange('jadwal', { ...j, [field]: value });

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.2 }}>
        <IconCalendarEvent size={18} color={theme.palette.primary.main} />
        <Typography variant="body2" fontWeight={700}>Jadwal & Sesi</Typography>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
        <Box>
          <CustomFormLabel htmlFor={`${idDasar}-tanggal`} sx={{ mt: 0 }}>Tanggal</CustomFormLabel>
          <PemilihTanggal
            id={`${idDasar}-tanggal`}
            value={ymdKeTanggal(j.tanggal)}
            onChange={(tanggal) => setJadwal('tanggal', tanggalDariPemilih(tanggal, j.tanggal || ''))}
            disabled={disabled}
            slotProps={{ textField: { size: 'small' } }}
          />
        </Box>
        <Box>
          <CustomFormLabel htmlFor={`${idDasar}-sesi`} sx={{ mt: 0 }}>Sesi</CustomFormLabel>
          <CustomSelect
            id={`${idDasar}-sesi`}
            value={sesi || ''}
            onChange={(e) => onChange('sesi', e.target.value)}
            disabled={disabled}
            size="small"
            displayEmpty
            fullWidth
          >
            <MenuItem value="" disabled>Pilih sesi</MenuItem>
            {SESI_OPTIONS.map((opt) => (
              <MenuItem key={opt} value={opt}>{opt}</MenuItem>
            ))}
          </CustomSelect>
        </Box>
        <Box>
          <CustomFormLabel htmlFor={`${idDasar}-jam-mulai`} sx={{ mt: 0 }}>Jam Mulai</CustomFormLabel>
          <PemilihJam
            id={`${idDasar}-jam-mulai`}
            value={hmKeTanggal(j.jamMulai)}
            onChange={(jam) => setJadwal('jamMulai', jamDariPemilih(jam, j.jamMulai || ''))}
            disabled={disabled}
            slotProps={{ textField: { size: 'small' } }}
          />
        </Box>
        <Box>
          <CustomFormLabel htmlFor={`${idDasar}-jam-selesai`} sx={{ mt: 0 }}>Jam Selesai</CustomFormLabel>
          <PemilihJam
            id={`${idDasar}-jam-selesai`}
            value={hmKeTanggal(j.jamSelesai)}
            onChange={(jam) => setJadwal('jamSelesai', jamDariPemilih(jam, j.jamSelesai || ''))}
            disabled={disabled}
            slotProps={{ textField: { size: 'small' } }}
          />
        </Box>
        <TextField
          label="Lokasi / Ruang"
          size="small"
          placeholder="Mis. Aula / Lab TKJ"
          value={lokasi || ''}
          onChange={(e) => onChange('lokasi', e.target.value)}
          disabled={disabled}
          sx={{ gridColumn: { sm: '1 / -1' } }}
        />
      </Box>
    </Box>
  );
};

JadwalSesiForm.propTypes = {
  jadwal: PropTypes.object,
  sesi: PropTypes.string,
  lokasi: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  disabled: PropTypes.bool,
};

export default JadwalSesiForm;
