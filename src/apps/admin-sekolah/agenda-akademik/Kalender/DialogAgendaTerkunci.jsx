// Agenda yang tidak boleh diubah akun ini (menyentuh tanggal lampau di portal Waka): isinya saja, tanpa Simpan atau Hapus.
import PropTypes from 'prop-types';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';
import {
  formatRentang, judulAgendaTampil, labelJenis, labelSifatHari,
} from 'src/apps/agenda-akademik/aturanAgenda';
import { labelCakupan } from 'src/apps/agenda-akademik/aturanCakupan';
import { PESAN_UBAH_LAMPAU } from './pesanLampau';

const Baris = ({ label, children }) => (
  <Box sx={{ mb: 1.5 }}>
    <Typography variant="caption" color="text.secondary" component="div">{label}</Typography>
    <Typography variant="body1" component="div" sx={{ overflowWrap: 'anywhere' }}>{children}</Typography>
  </Box>
);

Baris.propTypes = { label: PropTypes.string.isRequired, children: PropTypes.node };

const DialogAgendaTerkunci = ({ agenda, sasaran, onTutup }) => (
  <Dialog open onClose={onTutup} fullWidth maxWidth="sm" aria-labelledby="judul-agenda-terkunci">
    <DialogTitle id="judul-agenda-terkunci">{judulAgendaTampil(agenda.judul)}</DialogTitle>
    <DialogContent>
      <Baris label="Tanggal">{formatRentang(agenda.tanggal_mulai, agenda.tanggal_selesai)}</Baris>
      <Baris label="Jenis">{labelJenis(agenda.jenis)}</Baris>
      <Baris label="Pada hari itu">{labelSifatHari(agenda.sifat_hari, agenda.jam_pulang)}</Baris>
      <Baris label="Untuk">{labelCakupan(agenda, sasaran).lengkap}</Baris>
      <Alert severity="info" sx={{ mt: 1 }}>{PESAN_UBAH_LAMPAU}</Alert>
    </DialogContent>
    <DialogActions sx={{ px: 3, pb: 2.5 }}>
      <Button type="button" variant="outlined" onClick={onTutup}>Tutup</Button>
    </DialogActions>
  </Dialog>
);

DialogAgendaTerkunci.propTypes = {
  agenda: PropTypes.object.isRequired,
  sasaran: PropTypes.shape({ tingkat: PropTypes.array.isRequired }).isRequired,
  onTutup: PropTypes.func.isRequired,
};

export default DialogAgendaTerkunci;
