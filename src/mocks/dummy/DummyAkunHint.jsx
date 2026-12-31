import PropTypes from 'prop-types';
import { Alert, Box, Button, Typography } from '@mui/material';
import { AKUN_DUMMY } from './akunDummy';

// Petunjuk akun dummy di halaman login (hanya dirender di mode development).
const DummyAkunHint = ({ onPilih, akun = AKUN_DUMMY, sx }) => (
  <Alert severity="info" sx={{ mb: 2, ...sx }}>
    <Typography variant="subtitle2">Mode dummy (development)</Typography>
    <Typography variant="body2" sx={{ mb: 1 }}>
      Klik untuk mengisi akun contoh. Password: <code>{akun[0]?.password}</code>
    </Typography>
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
      {akun.map((a) => (
        <Button key={a.email} size="small" variant="outlined" onClick={() => onPilih(a)} sx={{ textTransform: 'none' }}>
          {a.label}
        </Button>
      ))}
    </Box>
  </Alert>
);

DummyAkunHint.propTypes = {
  onPilih: PropTypes.func.isRequired,
  akun: PropTypes.array,
  sx: PropTypes.object,
};

export default DummyAkunHint;
