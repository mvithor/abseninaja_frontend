import PropTypes from 'prop-types';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';

/** Konfirmasi sebelum menyimpan catatan yang memuat kalimat pelapor (rancangan `adCopied`). */
const PeringatanSalinan = ({ kodeTiket, diUraian, onUbah, onSimpan }) => (
  <Dialog open onClose={onUbah} maxWidth="sm" fullWidth>
    <DialogTitle>
      {diUraian ? 'Uraian menyalin teks pengaduan' : 'Isian menyalin teks pengaduan'}
      <Typography variant="body2" color="text.secondary">Tiket {kodeTiket}</Typography>
    </DialogTitle>
    <DialogContent>
      <Typography variant="body2">
        {`Sebagian ${diUraian ? 'uraian' : 'isian'} sama dengan kalimat pelapor. Kalimat itu bisa mengarah ke identitas pelapor, dan catatan jurnal bisa dibaca BK lain. Tulis ulang dengan kata sendiri, atau simpan tetap bila memang perlu.`}
      </Typography>
    </DialogContent>
    <DialogActions>
      <Button color="inherit" onClick={onSimpan}>Simpan tetap</Button>
      <Button variant="contained" onClick={onUbah}>Ubah dulu</Button>
    </DialogActions>
  </Dialog>
);

PeringatanSalinan.propTypes = {
  kodeTiket: PropTypes.string,
  diUraian: PropTypes.bool,
  onUbah: PropTypes.func.isRequired,
  onSimpan: PropTypes.func.isRequired,
};

export default PeringatanSalinan;
