import PropTypes from 'prop-types';
import {
  Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography,
} from '@mui/material';

const gayaTeks = { fontSize: 14, lineHeight: 1.5, overflowWrap: 'anywhere' };

/** Kotak konfirmasi sebelum `ganti: true` (28.4): ambang lama dan baru tiap kelas. Batal tidak mengirim apa pun. */
export default function KonfirmasiGanti({
  buka, daftar, onSetuju, onBatal,
}) {
  return (
    <Dialog open={buka} onClose={onBatal} maxWidth="sm" fullWidth aria-labelledby="judul-ganti-struktur" aria-describedby="uraian-ganti-struktur">
      <DialogTitle id="judul-ganti-struktur">Ganti struktur lama?</DialogTitle>
      <DialogContent dividers>
        <Typography id="uraian-ganti-struktur" sx={gayaTeks}>
          Struktur atau batas nilai lama pada kelas berikut diganti dengan isi KKTP. Urutan batas nilai: remedial bagian tertentu / KKTP / pengayaan.
        </Typography>
        <Box component="ul" sx={{ m: 0, mt: 1.5, pl: 2.5, display: 'flex', flexDirection: 'column', gap: 1 }}>
          {daftar.map((k) => (
            <li key={k.id}>
              <Typography sx={{ ...gayaTeks, fontWeight: 600 }}>{k.nama}</Typography>
              <Typography sx={gayaTeks}>{`Batas nilai sekarang: ${k.lama}.`}</Typography>
              <Typography sx={gayaTeks}>
                {k.baru ? `Batas nilai baru: ${k.baru}.` : 'Batas nilai tetap, karena dokumen tidak memuat ambang.'}
              </Typography>
              {k.struktur && <Typography sx={gayaTeks}>Lingkup materi dan TP lama diganti.</Typography>}
            </li>
          ))}
        </Box>
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap', gap: 1, px: 3 }}>
        <Button autoFocus onClick={onBatal}>Batal</Button>
        <Button variant="contained" color="warning" onClick={onSetuju}>Ganti dan terapkan</Button>
      </DialogActions>
    </Dialog>
  );
}

KonfirmasiGanti.propTypes = {
  buka: PropTypes.bool.isRequired,
  daftar: PropTypes.array.isRequired,
  onSetuju: PropTypes.func.isRequired,
  onBatal: PropTypes.func.isRequired,
};
