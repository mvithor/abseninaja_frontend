// STUB (penulis 3): sebelumnya, tombol kalender, berikutnya, "Hari ini". Kontrak props:
//   tanggal  'YYYY-MM-DD' yang sedang ditampilkan
//   hariIni  'YYYY-MM-DD' hari ini menurut server (sebelum dimuat: tanggal di zona sekolah)
//   onUbah   onUbah(tanggal) berpindah; onUbah(null) kembali ke hari ini
// Geser dengan `geserTanggal`, format dengan `judulTanggal` (aturan.js), supaya tidak terpeleset zona.
import PropTypes from 'prop-types';
import { Box, Button, Typography } from '@mui/material';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { geserTanggal, judulTanggal } from './aturan.js';

const NavigasiTanggal = ({ tanggal, hariIni, onUbah }) => (
  <Box role="group" aria-label="Pilih tanggal" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
    <Button variant="outlined" aria-label="Hari sebelumnya" onClick={() => onUbah(geserTanggal(tanggal, -1))}>
      <IconChevronLeft size={18} aria-hidden="true" />
    </Button>
    <Typography variant="subtitle2">{judulTanggal(tanggal)}</Typography>
    <Button variant="outlined" aria-label="Hari berikutnya" onClick={() => onUbah(geserTanggal(tanggal, 1))}>
      <IconChevronRight size={18} aria-hidden="true" />
    </Button>
    {tanggal !== hariIni && <Button variant="text" onClick={() => onUbah(null)}>Hari ini</Button>}
  </Box>
);

NavigasiTanggal.propTypes = {
  tanggal: PropTypes.string.isRequired,
  hariIni: PropTypes.string.isRequired,
  onUbah: PropTypes.func.isRequired,
};

export default NavigasiTanggal;
