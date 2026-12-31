import PropTypes from 'prop-types';
import { Box, Chip, Stack, Typography } from '@mui/material';

/** Satu pratinjau kop. Draf yang belum disimpan dibedakan lewat garis putus, warna peringatan, dan label. */
const PratinjauKop = ({ baris, logoUrl = null, belumTersimpan = false, catatan = '' }) => (
  <Box
    data-testid={belumTersimpan ? 'kop-draf' : 'kop-tersimpan'}
    sx={{
      border: belumTersimpan ? '2px dashed' : '1px solid',
      borderColor: belumTersimpan ? 'warning.main' : 'divider',
      borderRadius: 2,
      p: 2,
    }}
  >
    <Chip
      size="small"
      color={belumTersimpan ? 'warning' : 'success'}
      label={belumTersimpan ? 'Pratinjau belum disimpan' : 'Tersimpan di server'}
      sx={{ mb: 1.5 }}
    />
    <Stack
      direction="row"
      spacing={1.5}
      alignItems="center"
      sx={{ borderBottom: '3px double', borderColor: 'text.primary', pb: 1.5 }}
    >
      {logoUrl ? (
        <Box
          component="img"
          src={logoUrl}
          alt={belumTersimpan ? 'Logo pada pratinjau belum disimpan' : 'Logo sekolah pada kop'}
          sx={{ width: 56, height: 56, objectFit: 'contain', flexShrink: 0 }}
        />
      ) : null}
      <Box sx={{ flex: 1, minWidth: 0, textAlign: 'center' }}>
        {baris.map((teks, urutan) => (
          // Baris kop boleh kembar, jadi kuncinya memakai urutan.
          <Typography key={`${urutan}-${teks}`} variant="body2" sx={{ overflowWrap: 'anywhere' }}>
            {teks}
          </Typography>
        ))}
      </Box>
    </Stack>
    {catatan ? (
      <Typography variant="caption" color="textSecondary" display="block" sx={{ mt: 1 }}>
        {catatan}
      </Typography>
    ) : null}
  </Box>
);

PratinjauKop.propTypes = {
  baris: PropTypes.arrayOf(PropTypes.string).isRequired,
  logoUrl: PropTypes.string,
  belumTersimpan: PropTypes.bool,
  catatan: PropTypes.string,
};

export default PratinjauKop;
