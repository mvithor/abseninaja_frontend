// Tombol "Masuk sebagai" di halaman masuk (hanya build demo). Hanya memilih akun (dan halaman awal bila peran itu punya);
// alur masuknya milik AuthLogin.
import PropTypes from 'prop-types';
import { useState } from 'react';
import { Box, Button, Typography } from '@mui/material';
import { TOMBOL_PERAN, toko } from './sumber.js';

export default function TombolDemo({ sibuk, onPilih }) {
  const [galat, setGalat] = useState('');

  const pilih = async ({ peran, awal }) => {
    setGalat('');
    try {
      const isi = await toko.ambil(peran);
      toko.pilih(peran);
      onPilih(isi.login.email, awal);
    } catch {
      setGalat('Data demo belum dapat dimuat. Coba lagi.');
    }
  };

  return (
    <Box sx={{ mb: 3 }}>
      <Typography component="h2" sx={{ fontWeight: 700, fontSize: 15, mb: 1 }}>
        Masuk sebagai
      </Typography>
      {TOMBOL_PERAN.length === 0 ? (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>Rekaman demo belum tersedia.</Typography>
      ) : (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          {TOMBOL_PERAN.map((baris) => (
            <Button key={baris.peran} type="button" variant="outlined" disabled={sibuk} onClick={() => pilih(baris)} sx={{ minHeight: 44 }}>
              {baris.label}
            </Button>
          ))}
        </Box>
      )}
      {galat && <Typography role="alert" variant="body2" sx={{ color: 'error.main', mt: 1 }}>{galat}</Typography>}
    </Box>
  );
}

TombolDemo.propTypes = { sibuk: PropTypes.bool, onPilih: PropTypes.func.isRequired };
