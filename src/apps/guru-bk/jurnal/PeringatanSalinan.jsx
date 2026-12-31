import PropTypes from 'prop-types';
import { Box, Button } from '@mui/material';
import DialogBk from '../tampilan/DialogBk';

/** Konfirmasi sebelum menyimpan catatan yang memuat kalimat pelapor (rancangan `adCopied`). */
const PeringatanSalinan = ({ kodeTiket, diUraian, onUbah, onSimpan }) => (
  <DialogBk
    open
    tanpaBatal
    onClose={onUbah}
    judul={diUraian ? 'Uraian menyalin teks pengaduan' : 'Isian menyalin teks pengaduan'}
    keterangan={`Tiket ${kodeTiket}`}
    utama={(
      <>
        <Button variant="outlined" onClick={onSimpan}>Simpan tetap</Button>
        <Button variant="contained" onClick={onUbah}>Ubah dulu</Button>
      </>
    )}
  >
    <Box component="p" sx={{ m: 0, lineHeight: 1.7 }}>
      {`Sebagian ${diUraian ? 'uraian' : 'isian'} sama dengan kalimat pelapor. Kalimat itu bisa mengarah ke identitas pelapor, dan catatan jurnal bisa dibaca BK lain. Tulis ulang dengan kata-kata sendiri, atau simpan tetap bila memang perlu.`}
    </Box>
  </DialogBk>
);

PeringatanSalinan.propTypes = {
  kodeTiket: PropTypes.string,
  diUraian: PropTypes.bool,
  onUbah: PropTypes.func.isRequired,
  onSimpan: PropTypes.func.isRequired,
};

export default PeringatanSalinan;
