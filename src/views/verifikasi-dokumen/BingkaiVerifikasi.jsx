// Bingkai bersama halaman publik verifikasi dokumen: kartu di tengah, judul, tautan ke beranda, dan meta halaman.

import { useEffect } from 'react';
import PropTypes from 'prop-types';
import { Link as RouterLink } from 'react-router-dom';
import { Box, Typography } from '@mui/material';
import { JUDUL_HALAMAN } from 'src/apps/verifikasi-dokumen/aturanVerifikasi';

// Meta halaman selama aktif: tanpa indeks mesin pencari dan tanpa Referer pada permintaan keluar.
function usePetaHalaman() {
  useEffect(() => {
    const judulLama = document.title;
    document.title = JUDUL_HALAMAN;
    const dibuat = [['robots', 'noindex,nofollow'], ['referrer', 'no-referrer']].map(([nama, isi]) => {
      const meta = document.createElement('meta');
      meta.setAttribute('name', nama);
      meta.setAttribute('content', isi);
      document.head.appendChild(meta);
      return meta;
    });
    return () => {
      dibuat.forEach((meta) => meta.parentNode?.removeChild(meta));
      document.title = judulLama;
    };
  }, []);
}

const BingkaiVerifikasi = ({ children }) => {
  usePetaHalaman();
  return (
    <Box
      component="main"
      sx={{
        minHeight: '100vh', display: 'flex', justifyContent: 'center', alignItems: { xs: 'flex-start', sm: 'center' },
        p: { xs: 2, sm: 3 }, bgcolor: 'background.default', color: 'text.primary', boxSizing: 'border-box',
        '@media print': { minHeight: 'auto', p: 0, bgcolor: '#fff', color: '#000' },
      }}
    >
      <Box
        sx={{
          width: '100%', maxWidth: 560, minWidth: 0, p: { xs: 2, sm: 3 }, borderRadius: 2, border: 1, borderColor: 'divider',
          bgcolor: 'background.paper', boxSizing: 'border-box',
          '@media print': { maxWidth: 'none', border: 0, p: 0, bgcolor: '#fff' },
        }}
      >
        <Typography component="h1" variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>{JUDUL_HALAMAN}</Typography>
        {children}
        <Box displayPrint="none" sx={{ mt: 3, textAlign: 'center' }}>
          <Typography component={RouterLink} to="/" variant="body2" sx={{ color: 'text.secondary' }}>Kembali ke beranda</Typography>
        </Box>
      </Box>
    </Box>
  );
};

BingkaiVerifikasi.propTypes = { children: PropTypes.node };

export default BingkaiVerifikasi;
