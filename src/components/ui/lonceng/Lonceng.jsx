// Tombol lonceng berlencana dan panelnya (rancangan waka.html), dipakai semua portal. Isi panel diberikan pemanggil dan baru
// dipasang saat panel dibuka, jadi daftarnya tidak diminta sebelum itu. Di ponsel panel menjadi lembar dari bawah.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { Badge, IconButton, Popover, useMediaQuery } from '@mui/material';
import { IconBell } from '@tabler/icons-react';
import { VARIABEL } from '../../../apps/kepala-sekolah/desain/variabel.js';
import { LATAR_GELAP_DIALOG, MEDIA, MEREK, PERMUKAAN, TINTA } from '../../../theme/admin/token.js';
import './lonceng.css';

const TOMBOL = {
  width: 44, height: 44, flexShrink: 0, borderRadius: '12px',
  '&:hover': { backgroundColor: PERMUKAAN.kabut, color: TINTA[900] },
  '&:active': { backgroundColor: MEREK[50] },
  '&.Mui-focusVisible': { outline: `2px solid ${MEREK[500]}`, outlineOffset: '2px' },
};

// Akar lencana seluas tombol, jadi letak angkanya dihitung dari tombol seperti di rancangan (.bell .bd).
const LENCANA = {
  width: 44, height: 44, alignItems: 'center', justifyContent: 'center',
  '& .MuiBadge-badge': {
    top: 2, right: -2, minWidth: 20, height: 20, padding: '0 5px', borderRadius: '6px', backgroundColor: MEREK[600],
    color: PERMUKAAN.kertas, font: "600 12px/20px 'Open Sans', sans-serif", fontVariantNumeric: 'tabular-nums',
  },
  // Lencana tersembunyi (angka nol) tetap memakai skala nol bawaan.
  '& .MuiBadge-badge:not(.MuiBadge-invisible)': { transform: 'none' },
};

// `!important` menimpa letak yang dihitung Popover.
const LEMBAR = {
  position: 'fixed', top: 'auto !important', left: '0 !important', right: 0, bottom: 0, width: '100%', maxWidth: '100% !important',
  m: 0, borderRadius: '12px 12px 0 0', borderWidth: '1px 0 0', pb: 'env(safe-area-inset-bottom)',
};

/** `children(tutup)`: isi panel. */
const Lonceng = ({ jumlah = 0, children }) => {
  const [jangkar, setJangkar] = useState(null);
  const ponsel = useMediaQuery(MEDIA.ponsel);
  const tutup = () => setJangkar(null);
  return (
    <>
      <IconButton
        color="inherit"
        aria-label={jumlah ? `Notifikasi, ${jumlah} belum dibaca` : 'Notifikasi'}
        aria-haspopup="dialog"
        aria-expanded={Boolean(jangkar)}
        onClick={(e) => setJangkar(e.currentTarget)}
        sx={TOMBOL}
      >
        <Badge badgeContent={jumlah} max={99} sx={LENCANA}>
          <IconBell size={20} stroke={1.6} aria-hidden="true" />
        </Badge>
      </IconButton>
      <Popover
        open={Boolean(jangkar)}
        anchorEl={jangkar}
        onClose={tutup}
        transitionDuration={0}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        slotProps={{
          // Hanya lembar di ponsel yang menggelapkan halaman.
          backdrop: { invisible: !ponsel, sx: ponsel ? { backgroundColor: LATAR_GELAP_DIALOG } : undefined },
          paper: {
            className: 'lc',
            role: 'dialog',
            'aria-label': 'Notifikasi',
            sx: {
              ...VARIABEL, width: 400, maxWidth: 'calc(100vw - 24px)', mt: '14px', overflow: 'hidden',
              backgroundColor: PERMUKAAN.kertas, backgroundImage: 'none', border: `1px solid ${PERMUKAAN.garis}`,
              borderRadius: '12px', boxShadow: VARIABEL['--sh-menu'], ...(ponsel && LEMBAR),
            },
          },
        }}
      >
        {jangkar && children(tutup)}
      </Popover>
    </>
  );
};

Lonceng.propTypes = { jumlah: PropTypes.number, children: PropTypes.func.isRequired };

export default Lonceng;
