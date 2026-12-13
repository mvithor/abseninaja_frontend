// Keterangan teks di bawah kisi. Tanpa garis tepi: pembeda hanya ikon dan latar tipis.
import PropTypes from 'prop-types';
import { Box, Typography } from '@mui/material';
import IkonStatus from './IkonStatus';

const BUTIR = [
  { kunci: 'libur', ikon: 'IconCalendarOff', warna: 'error', teks: 'Libur' },
  { kunci: 'kbm', ikon: 'IconBook', warna: 'success', teks: 'Masuk, ada pelajaran' },
  { kunci: 'nonkbm', ikon: 'IconCalendarEvent', warna: 'warning', teks: 'Masuk, tanpa pelajaran' },
  { kunci: 'pulang', ikon: 'IconClock', warna: 'info', teks: 'Pulang cepat' },
  { kunci: 'kunci', ikon: 'IconLock', warnaLangsung: 'text.secondary', teks: 'Libur nasional atau lama: terkunci' },
  { kunci: 'mingguan', swatch: true, teks: 'Libur mingguan' },
  { kunci: 'pola', ikon: 'IconAlertTriangle', warna: 'warning', teks: 'Pola belum lengkap' },
  { kunci: 'khusus', ikon: 'IconUsers', warnaLangsung: 'text.secondary', teks: 'Ada agenda khusus tingkat atau kelas' },
];

/** `butir` bawaan memuat keterangan kalender sekolah; halaman lain menyodorkan daftarnya sendiri. */
const LegendaKalender = ({ butir = BUTIR }) => (
  <Box
    component="ul"
    aria-label="Keterangan kalender"
    sx={{ display: 'flex', flexWrap: 'wrap', gap: 2.5, listStyle: 'none', m: 0, mt: 1.5, p: 0 }}
  >
    {butir.map((b) => (
      <Box component="li" key={b.kunci} sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
        {b.swatch ? (
          <Box aria-hidden="true" sx={{ width: 14, height: 14, borderRadius: '3px', bgcolor: 'grey.100' }} />
        ) : (
          <IkonStatus nama={b.ikon} warna={b.warna} warnaLangsung={b.warnaLangsung} />
        )}
        <Typography variant="caption" color="text.secondary">{b.teks}</Typography>
      </Box>
    ))}
  </Box>
);

LegendaKalender.propTypes = {
  butir: PropTypes.arrayOf(PropTypes.shape({
    kunci: PropTypes.string.isRequired,
    teks: PropTypes.string.isRequired,
    ikon: PropTypes.string,
    warna: PropTypes.string,
    warnaLangsung: PropTypes.string,
    swatch: PropTypes.bool,
  })),
};

export default LegendaKalender;
