// Kepala halaman (.kepala): judul, subjudul menurut keadaan (aturan.js), dan navigasi tanggal di kanan.
//   daftar   semua sesi tanggal ini (tanpa saringan), untuk menghitung kelas dan sesi
//   galat    true bila permintaan daftar terakhir gagal
import PropTypes from 'prop-types';
import { Box, Typography } from '@mui/material';
import { subjudulSesi } from './aturan.js';
import { bentukMeta, bentukSesi } from './bentuk.js';
import { PONSEL, SEDANG } from './daftar/gayaDasar.js';

const KepalaSesi = ({ namaSekolah, meta, daftar, galat, children }) => (
  <Box
    component="header"
    sx={{
      display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: '16px',
      [SEDANG]: { flexDirection: 'column', alignItems: 'flex-start', gap: '14px' },
      [PONSEL]: { alignItems: 'stretch' },
    }}
  >
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="h2" component="h1" sx={{ m: 0, [PONSEL]: { lineHeight: 1.3 } }}>Sesi Mengajar</Typography>
      <Typography
        variant="subtitle1"
        component="p"
        color="text.secondary"
        sx={{ m: '2px 0 0', overflowWrap: 'anywhere', [PONSEL]: { fontSize: '14px', lineHeight: 1.5 } }}
      >
        {subjudulSesi({ namaSekolah, meta, daftar, galat })}
      </Typography>
    </Box>
    {children}
  </Box>
);

KepalaSesi.propTypes = {
  namaSekolah: PropTypes.string.isRequired,
  meta: bentukMeta,
  daftar: PropTypes.arrayOf(bentukSesi),
  galat: PropTypes.bool.isRequired,
  children: PropTypes.node.isRequired,
};

export default KepalaSesi;
