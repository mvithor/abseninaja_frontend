// Spanduk di atas strip angka: hari libur dan jam sekolah yang belum diatur.
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { Box, Typography } from '@mui/material';
import { IconAlertTriangle, IconArrowRight, IconCalendarEvent } from '@tabler/icons-react';
import { teksSekolahBerikutnya } from '../aturan/keadaan.js';
import { RUTE } from '../aturan/tujuan.js';
import { PONSEL } from '../umum/layar.js';

const Spanduk = ({ label, ikon, peringatan, children, ke, tautan }) => (
  <Box
    component="aside"
    aria-label={label}
    sx={(t) => ({
      display: 'flex', alignItems: 'center', gap: 1.5, minHeight: 56, borderRadius: '12px', p: '6px 8px 6px 20px',
      bgcolor: peringatan ? t.admin.penanda : t.admin.warna.kabut,
      [PONSEL]: { flexWrap: 'wrap', alignItems: 'flex-start', p: '12px 16px', gap: 1 },
    })}
  >
    <Box aria-hidden sx={(t) => ({ color: peringatan ? t.admin.status.terlambat : t.admin.warna.fokus, display: 'flex' })}>
      {ikon}
    </Box>
    <Typography variant="subtitle1" sx={{ flex: 1, minWidth: 0 }}>{children}</Typography>
    <Box
      component={Link}
      to={ke}
      sx={(t) => ({
        display: 'inline-flex', alignItems: 'center', gap: 0.75, minHeight: 44, px: 1.5, color: t.admin.warna.tautan,
        fontSize: '0.8125rem', fontWeight: 600, textDecoration: 'none', whiteSpace: 'nowrap', borderRadius: '12px',
        '&:hover': { textDecoration: 'underline' },
        [PONSEL]: { flexBasis: '100%', pl: '28px' },
      })}
    >
      {tautan} <IconArrowRight size={16} aria-hidden />
    </Box>
  </Box>
);
Spanduk.propTypes = {
  label: PropTypes.string.isRequired,
  ikon: PropTypes.node.isRequired,
  peringatan: PropTypes.bool,
  children: PropTypes.node.isRequired,
  ke: PropTypes.string.isRequired,
  tautan: PropTypes.string.isRequired,
};

/** Kalimat hari sekolah berikutnya dibuang bila server tidak mengirimnya. */
export const SpandukLibur = ({ sekolahBerikutnya }) => {
  const berikut = teksSekolahBerikutnya(sekolahBerikutnya);
  return (
    <Spanduk label="Hari libur" ikon={<IconCalendarEvent size={18} stroke={1.8} />} ke={RUTE.agenda} tautan="Lihat agenda">
      <Box component="strong" sx={{ fontWeight: 600 }}>Hari libur.</Box>
      {` Tidak ada sesi hari ini.${berikut ? ` Sesi berikutnya ${berikut}.` : ''}`}
    </Spanduk>
  );
};
SpandukLibur.propTypes = { sekolahBerikutnya: PropTypes.object };

export const PERINGATAN_JAM_KOSONG = 'Jam sekolah belum diatur, semua murid dicatat Hadir.';

export const SpandukJamSekolah = () => (
  <Spanduk label="Peringatan jam sekolah" ikon={<IconAlertTriangle size={18} stroke={1.8} />} peringatan ke={RUTE.jamSekolah} tautan="Atur jam sekolah">
    {PERINGATAN_JAM_KOSONG}
  </Spanduk>
);
