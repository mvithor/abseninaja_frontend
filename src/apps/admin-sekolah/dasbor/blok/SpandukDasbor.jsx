// Spanduk di atas strip angka: hari libur, jam sekolah yang belum diatur, dan pengingat penyiapan.
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { Box, ButtonBase, Typography } from '@mui/material';
import { IconAlertTriangle, IconArrowRight, IconCalendarEvent, IconX } from '@tabler/icons-react';
import { teksSekolahBerikutnya } from '../aturan/keadaan.js';
import { RUTE } from '../aturan/tujuan.js';
import { PONSEL } from '../umum/layar.js';

/**
 * Tindakan berupa tautan (`ke`) atau tombol (`onAksi`). `onTutup` menambah tombol silang; di ponsel silang tetap di baris
 * teks dan tindakannya di bawah.
 */
export const Spanduk = ({ label, ikon, peringatan, children, ke, onAksi, sibuk, tautan, onTutup, labelTutup }) => (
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
      {...(ke ? { component: Link, to: ke } : { component: 'button', type: 'button', onClick: onAksi, disabled: sibuk })}
      sx={(t) => ({
        display: 'inline-flex', alignItems: 'center', gap: 0.75, minHeight: 44, px: 1.5, color: t.admin.warna.tautan,
        fontSize: '0.8125rem', fontWeight: 600, textDecoration: 'none', whiteSpace: 'nowrap', borderRadius: '12px',
        border: 0, m: 0, py: 0, background: 'transparent', fontFamily: 'inherit', cursor: 'pointer',
        '&:hover': { textDecoration: 'underline' },
        '&:focus-visible': { outline: `2px solid ${t.admin.warna.fokus}`, outlineOffset: 2 },
        '&:disabled': { opacity: 0.55, cursor: 'default' },
        [PONSEL]: { flexBasis: '100%', pl: '28px', order: 1 },
      })}
    >
      {tautan} <IconArrowRight size={16} aria-hidden />
    </Box>
    {onTutup && (
      <ButtonBase
        aria-label={labelTutup}
        onClick={onTutup}
        sx={(t) => ({
          flex: '0 0 44px', width: 44, height: 44, borderRadius: '12px', color: t.admin.warna.tinta700,
          '&:hover': { backgroundColor: t.admin.warna.kertas },
          [PONSEL]: { m: '-10px -12px -10px 0' },
        })}
      >
        <IconX size={18} stroke={1.6} aria-hidden="true" />
      </ButtonBase>
    )}
  </Box>
);
Spanduk.propTypes = {
  label: PropTypes.string.isRequired,
  ikon: PropTypes.node.isRequired,
  peringatan: PropTypes.bool,
  children: PropTypes.node.isRequired,
  ke: PropTypes.string,
  onAksi: PropTypes.func,
  sibuk: PropTypes.bool,
  tautan: PropTypes.string.isRequired,
  onTutup: PropTypes.func,
  labelTutup: PropTypes.string,
};

/** Kalimat hari sekolah berikutnya dibuang bila server tidak mengirimnya. */
export const SpandukLibur = ({ sekolahBerikutnya }) => {
  const berikut = teksSekolahBerikutnya(sekolahBerikutnya);
  return (
    <Spanduk label="Hari libur" ikon={<IconCalendarEvent size={18} stroke={1.8} />} ke={RUTE.agenda} tautan="Lihat agenda">
      <Box component="strong" sx={{ fontWeight: 600 }}>Hari libur.</Box>
      {` Tidak ada sesi hari ini.${berikut ? ` Hari sekolah berikutnya ${berikut}.` : ''}`}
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
