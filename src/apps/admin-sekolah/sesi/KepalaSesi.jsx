// STUB (penulis 2): kepala halaman. Kontrak props:
//   namaSekolah  nama sekolah, '' bila belum diketahui
//   meta         meta daftar, null selama memuat atau bila gagal
//   daftar       semua sesi tanggal ini (tanpa saringan), untuk menghitung kelas dan sesi
//   galat        true bila permintaan daftar terakhir gagal
//   children     navigasi tanggal, diletakkan di kanan
// Judul "Sesi Mengajar"; subjudul dari `subjudulSesi` (aturan.js).
import PropTypes from 'prop-types';
import { Box, Typography } from '@mui/material';
import { subjudulSesi } from './aturan.js';
import { bentukMeta, bentukSesi } from './bentuk.js';

const KepalaSesi = ({ namaSekolah, meta, daftar, galat, children }) => (
  <Box component="header" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 2 }}>
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="h2" component="h1">Sesi Mengajar</Typography>
      <Typography variant="body2" color="text.secondary">{subjudulSesi({ namaSekolah, meta, daftar, galat })}</Typography>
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
