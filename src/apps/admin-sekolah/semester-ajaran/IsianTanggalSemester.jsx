import { useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import { Alert, Typography } from '@mui/material';
import Grid from '@mui/material/Grid';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomTextField from 'src/components/forms/theme-elements/CustomTextField';

const KOLOM = [
  { name: 'tanggal_mulai', label: 'Tanggal mulai' },
  { name: 'tanggal_selesai', label: 'Tanggal selesai' },
];

/** Dua isian tanggal semester (item Grid) beserta keterangan dan pesan penahan yang menetap. */
export default function IsianTanggalSemester({ nilai, onChange, disabled = false, keterangan = '', galat = '' }) {
  const galatRef = useRef(null);
  useEffect(() => {
    if (galat) galatRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [galat]);

  return (
    <>
      {KOLOM.map(({ name, label }) => (
        <Grid key={name} size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor={name} sx={{ mt: 1.85 }}>{label}</CustomFormLabel>
          <CustomTextField
            id={name}
            name={name}
            type="date"
            value={nilai[name] ?? ''}
            onChange={onChange}
            fullWidth
            disabled={disabled}
          />
        </Grid>
      ))}
      {keterangan && (
        <Grid size={{ xs: 12 }}>
          <Typography variant="caption" color="text.secondary">{keterangan}</Typography>
        </Grid>
      )}
      {galat && (
        <Grid size={{ xs: 12 }}>
          <Alert ref={galatRef} severity="error">{galat}</Alert>
        </Grid>
      )}
    </>
  );
}

IsianTanggalSemester.propTypes = {
  nilai: PropTypes.shape({ tanggal_mulai: PropTypes.string, tanggal_selesai: PropTypes.string }).isRequired,
  onChange: PropTypes.func.isRequired,
  disabled: PropTypes.bool,
  keterangan: PropTypes.string,
  galat: PropTypes.string,
};
