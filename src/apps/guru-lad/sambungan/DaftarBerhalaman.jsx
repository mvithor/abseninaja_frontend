import { memo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, TextField, Typography,
} from '@mui/material';
import { potongHalaman } from './kehadiranSambung';

const gayaTombolHalaman = { textTransform: 'none', minHeight: 40, minWidth: 0, px: 1.5 };

/** Baris polos dengan satu gaya pada wadahnya: ratusan komponen bergaya per halaman terasa lambat di ponsel. */
const gayaDaftar = {
  m: 0, mt: 0.5, pl: 2.5, maxHeight: 220, overflowY: 'auto', '& > li': { fontSize: 14, lineHeight: 1.5, overflowWrap: 'anywhere' },
};

/**
 * Daftar `baris` (`{ kunci, teks }`) per halaman dalam kotak bergulir yang dapat difokus. Hanya halaman yang tampil yang
 * dipasang, jadi puluhan ribu baris tetap terjangkau; nomor halaman dapat diketik untuk melompat. Halaman milik daftar
 * ini sendiri, sehingga membukanya tidak merender ulang daftar lain.
 */
function DaftarBerhalaman({ label, baris }) {
  const [nomor, setNomor] = useState(1);
  const [ketik, setKetik] = useState('');
  const daftar = useRef(null);
  const h = potongHalaman(baris.length, nomor);

  const ke = (tujuan) => {
    setNomor(potongHalaman(baris.length, tujuan).nomor);
    setKetik('');
    if (daftar.current) daftar.current.scrollTop = 0;
  };
  const lompat = (e) => {
    e.preventDefault();
    if (ketik.trim() !== '') ke(Number(ketik));
  };
  const tombol = (teks, tujuan, mati) => (
    <Button variant="outlined" disabled={mati} onClick={() => ke(tujuan)} aria-label={`${teks}: ${label}`} sx={gayaTombolHalaman}>
      {teks}
    </Button>
  );

  return (
    <Box>
      <Box component="ul" ref={daftar} tabIndex={0} aria-label={label} sx={gayaDaftar}>
        {baris.slice(h.awal, h.akhir).map((b) => <li key={b.kunci}>{b.teks}</li>)}
      </Box>
      {h.jumlahHalaman > 1 && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 1 }}>
          <Typography role="status" sx={{ fontSize: 14 }}>
            {`Baris ${h.awal + 1} sampai ${h.akhir} dari ${baris.length} (halaman ${h.nomor} dari ${h.jumlahHalaman}).`}
          </Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
            {tombol('Pertama', 1, h.nomor === 1)}
            {tombol('Sebelumnya', h.nomor - 1, h.nomor === 1)}
            {tombol('Berikutnya', h.nomor + 1, h.nomor === h.jumlahHalaman)}
            {tombol('Terakhir', h.jumlahHalaman, h.nomor === h.jumlahHalaman)}
            <Box component="form" noValidate onSubmit={lompat} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <TextField
                type="number"
                size="small"
                label="Ke halaman"
                value={ketik}
                onChange={(e) => setKetik(e.target.value)}
                inputProps={{ min: 1, max: h.jumlahHalaman, 'aria-label': `Ke halaman: ${label}` }}
                sx={{ width: 120 }}
              />
              <Button type="submit" variant="outlined" aria-label={`Buka halaman: ${label}`} sx={gayaTombolHalaman}>Buka</Button>
            </Box>
          </Box>
        </Box>
      )}
    </Box>
  );
}

DaftarBerhalaman.propTypes = {
  label: PropTypes.string.isRequired,
  baris: PropTypes.arrayOf(PropTypes.shape({
    kunci: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired, teks: PropTypes.string.isRequired,
  })).isRequired,
};

export default memo(DaftarBerhalaman);
