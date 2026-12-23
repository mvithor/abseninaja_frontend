// Halaman publik `/verifikasi`: jalan masuk bagi pembaca yang memegang PDF tercetak tanpa pemindai QR. Hanya menerima nomor
// dokumen, tidak memanggil jaringan; kode cek diminta oleh halaman `/verifikasi/:nomor`.

import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Button, TextField, Typography } from '@mui/material';
import { PESAN, normalisasiKode, normalisasiNomor } from 'src/apps/verifikasi-dokumen/aturanVerifikasi';
import BingkaiVerifikasi from './BingkaiVerifikasi';

const ID_NOMOR = 'nomor-dokumen';
const ID_BANTUAN = 'nomor-dokumen-bantuan';

const CariDokumen = () => {
  const navigate = useNavigate();
  const [nilai, setNilai] = useState('');
  const [galat, setGalat] = useState('');
  const inputRef = useRef(null);
  const ada = galat !== '';

  const kirim = (peristiwa) => {
    peristiwa.preventDefault();
    const nomor = normalisasiNomor(nilai);
    if (nomor === null) {
      setGalat(normalisasiKode(nilai) === '' ? PESAN.nomorKosong : PESAN.nomorBentuk);
      // Fokus kembali ke kolom agar pembaca layar mengumumkan galatnya lewat `aria-describedby` dan `role="alert"`.
      inputRef.current?.focus();
      return;
    }
    navigate(`/verifikasi/${nomor}`);
  };

  return (
    <BingkaiVerifikasi>
      <Typography sx={{ mt: 1.5 }}>
        Masukkan nomor dokumen yang tercetak di PDF. Kode cek diminta pada langkah berikutnya.
      </Typography>
      <Box component="form" onSubmit={kirim} noValidate sx={{ mt: 2 }}>
        <TextField
          id={ID_NOMOR}
          label="Nomor dokumen"
          value={nilai}
          onChange={(peristiwa) => setNilai(peristiwa.target.value)}
          error={ada}
          placeholder="ABN-2026-XXXX-XXXX-XXXX"
          autoComplete="off"
          fullWidth
          inputRef={inputRef}
          slotProps={{
            htmlInput: {
              autoComplete: 'off',
              autoCapitalize: 'characters',
              autoCorrect: 'off',
              spellCheck: false,
              'aria-invalid': ada,
              'aria-describedby': ID_BANTUAN,
              style: { fontFamily: 'monospace' },
            },
          }}
        />
        <Typography
          id={ID_BANTUAN}
          role={ada ? 'alert' : undefined}
          variant="body2"
          color="text.secondary"
          sx={{ mt: 0.75, fontWeight: ada ? 600 : 400, color: ada ? 'text.primary' : undefined }}
        >
          {galat || 'Tiga kelompok terakhir tidak memakai huruf I, L, O atau angka 0 dan 1.'}
        </Typography>
        <Button type="submit" variant="contained" fullWidth sx={{ mt: 2 }}>Periksa</Button>
      </Box>
    </BingkaiVerifikasi>
  );
};

export default CariDokumen;
