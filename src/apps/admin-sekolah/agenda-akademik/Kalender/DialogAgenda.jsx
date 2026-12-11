// Dialog Tambah (agenda null) dan Ubah agenda dari kalender. Isian dan aturannya sama dengan halaman form;
// keputusan mengirim, meminta alasan tanggal lampau, dan menutup dialog ada di halaman pemanggil.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import { susunBadanAgenda, validasiAgenda } from 'src/apps/agenda-akademik/aturanAgenda';
import IsianAgenda from '../Form/IsianAgenda';
import { isianAwalDialog } from './susunKalender';

const DialogAgenda = ({ agenda = null, awal = null, mengirim = false, terkunci = false, galat = '', onSimpan, onHapus, onTutup }) => {
  // Nilai server saat dialog dibuka: penanda `diperbarui_pada` mengikuti ini walau daftar dimuat ulang di belakang.
  const [dasar] = useState(agenda);
  const [isian, setIsian] = useState(() => isianAwalDialog(agenda, awal));
  const [galatBidang, setGalatBidang] = useState({});
  const sibuk = mengirim || terkunci;

  const ubah = (bidang) => (nilai) => {
    setIsian((lama) => ({ ...lama, [bidang]: nilai }));
    setGalatBidang((lama) => ({ ...lama, [bidang]: undefined }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (sibuk) return;
    const salah = validasiAgenda(isian);
    setGalatBidang(salah);
    if (Object.keys(salah).length > 0) return;
    const badan = susunBadanAgenda(isian, dasar);
    onSimpan(dasar ? { aksi: 'ubah', id: dasar.id, badan } : { aksi: 'tambah', badan });
  };

  return (
    <Dialog
      open
      onClose={() => { if (!mengirim) onTutup(); }}
      fullWidth
      maxWidth="sm"
      aria-labelledby="judul-dialog-agenda"
      slotProps={{ paper: { component: 'form', noValidate: true, onSubmit: handleSubmit } }}
    >
      <DialogTitle id="judul-dialog-agenda">{dasar ? 'Ubah agenda' : 'Tambah agenda'}</DialogTitle>
      <DialogContent>
        {galat ? <Alert severity="error" sx={{ mb: 1 }}>{galat}</Alert> : null}
        <Box sx={{ mt: -1 }}>
          <IsianAgenda isian={isian} galatBidang={galatBidang} onUbahIsian={setIsian} onUbahBidang={ubah} />
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, justifyContent: dasar ? 'space-between' : 'flex-end' }}>
        {dasar ? (
          <Button type="button" variant="contained" color="error" disabled={sibuk} onClick={() => onHapus(dasar)}>
            Hapus
          </Button>
        ) : null}
        <Box sx={{ display: 'flex', gap: 1.5 }}>
          <Button type="button" variant="outlined" onClick={onTutup} disabled={mengirim}>Batal</Button>
          <Button type="submit" variant="contained" disabled={sibuk}>{mengirim ? 'Menyimpan...' : 'Simpan'}</Button>
        </Box>
      </DialogActions>
    </Dialog>
  );
};

DialogAgenda.propTypes = {
  agenda: PropTypes.object,
  awal: PropTypes.shape({
    tanggal_mulai: PropTypes.string,
    tanggal_selesai: PropTypes.string,
    jenis: PropTypes.string,
  }),
  mengirim: PropTypes.bool,
  terkunci: PropTypes.bool,
  galat: PropTypes.string,
  onSimpan: PropTypes.func.isRequired,
  onHapus: PropTypes.func,
  onTutup: PropTypes.func.isRequired,
};

export default DialogAgenda;
