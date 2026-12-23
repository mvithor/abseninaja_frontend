// Halaman presensi pegawai dipakai semua akun berpersona presensi. Kerangka baru (kepala sekolah, guru, Arsip, dan akun
// khusus presensi; dipilih pilihKerangka, sama dengan FullLayout) sudah memberi huruf dan latar desain. Akun lain (BK,
// Waka, kepala jurusan) tetap di kerangka lama, jadi huruf desain dimuat di sini; desainnya hanya terang, jadi di tema
// gelap halaman diberi latar sendiri.
import PropTypes from 'prop-types';
import { Helmet } from 'react-helmet';
import { useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';
import { Box, useTheme } from '@mui/material';
import pilihKerangka from 'src/layouts/full/pilihKerangka';
import { PERMUKAAN, TAUTAN_HURUF } from 'src/theme/admin/token';

const GAYA_GELAP = Object.freeze({ bgcolor: PERMUKAAN.kertas, borderRadius: '8px', p: 2 });

const WadahPresensi = ({ children }) => {
  const { pathname } = useLocation();
  const berkerangka = useSelector((state) => pilihKerangka(pathname, state.user) !== null);
  const gelap = useTheme().palette.mode === 'dark';
  if (berkerangka) return children;
  return (
    <Box sx={gelap ? GAYA_GELAP : undefined}>
      <Helmet>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href={TAUTAN_HURUF} />
      </Helmet>
      {children}
    </Box>
  );
};

WadahPresensi.propTypes = { children: PropTypes.node.isRequired };

export default WadahPresensi;
