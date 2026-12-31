import PropTypes from 'prop-types';
import { Alert, Box, Button } from '@mui/material';

const sebut = (daftar) => daftar.map((s) => `${s.nama}${s.kelas?.nama ? ` (${s.kelas.nama})` : ''}`).join(', ');

/**
 * Mode Ubah: server mengganti seluruh daftar murid, jadi kiriman dari formulir yang basi menghapus perubahan editor lain.
 * `terbaru` daftar di server, `dipilih` daftar di formulir; keduanya sudah tanpa murid yang ditolak.
 */
const DaftarMuridBerubah = ({ terbaru, dipilih, onMuat, onPertahankan }) => {
  const idDipilih = new Set(dipilih.map((s) => s.id));
  const akanKeluar = terbaru.filter((s) => !idDipilih.has(s.id));
  return (
    <Alert severity="warning" sx={{ mt: 2 }}>
      Daftar murid catatan ini sudah diubah di tempat lain. Perubahan belum dikirim dan teks yang diketik tetap ada.
      <Box sx={{ mt: 1 }}>{`Daftar terbaru: ${sebut(terbaru) || 'tidak ada murid yang dapat ditampilkan'}.`}</Box>
      {akanKeluar.length > 0 && (
        <Box sx={{ mt: 0.5 }}>{`Menyimpan dengan daftar di formulir akan mengeluarkan: ${sebut(akanKeluar)}.`}</Box>
      )}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1.5 }}>
        <Button size="small" variant="outlined" color="inherit" onClick={onMuat}>Muat daftar terbaru</Button>
        <Button size="small" color="inherit" onClick={onPertahankan}>Pakai daftar di formulir</Button>
      </Box>
    </Alert>
  );
};

DaftarMuridBerubah.propTypes = {
  terbaru: PropTypes.array.isRequired,
  dipilih: PropTypes.array.isRequired,
  onMuat: PropTypes.func.isRequired,
  onPertahankan: PropTypes.func.isRequired,
};

export default DaftarMuridBerubah;
