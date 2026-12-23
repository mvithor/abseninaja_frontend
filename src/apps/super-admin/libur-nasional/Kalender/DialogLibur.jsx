// Dialog Tambah (libur null) dan Ubah libur nasional dari kalender. Isian dan aturannya sama dengan halaman form;
// keputusan mengirim, meminta alasan tanggal lampau atau dekat, dan menutup dialog ada di halaman pemanggil.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import { susunBadanLibur, validasiLibur } from 'src/apps/agenda-akademik/aturanLiburNasional';
import IsianLibur from '../IsianLibur';
import { isianAwalDialogLibur } from './susunLibur';

const DialogLibur = ({ libur = null, awal = null, mengirim = false, terkunci = false, galat = '', onSimpan, onHapus, onTutup }) => {
  // Nilai server saat dialog dibuka: tanggal lama ikut diperiksa walau daftar dimuat ulang di belakang.
  const [dasar] = useState(libur);
  const [isian, setIsian] = useState(() => isianAwalDialogLibur(libur, awal));
  const [galatBidang, setGalatBidang] = useState({});
  const sibuk = mengirim || terkunci;

  const ubah = (bidang) => (nilai) => {
    setIsian((lama) => ({ ...lama, [bidang]: nilai }));
    setGalatBidang((lama) => ({ ...lama, [bidang]: undefined }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (sibuk) return;
    const salah = validasiLibur(isian);
    setGalatBidang(salah);
    if (Object.keys(salah).length > 0) return;
    const badan = susunBadanLibur(isian);
    onSimpan(dasar ? { aksi: 'ubah', id: dasar.id, badan } : { aksi: 'tambah', badan });
  };

  return (
    <Dialog
      open
      onClose={() => { if (!mengirim) onTutup(); }}
      fullWidth
      maxWidth="sm"
      aria-labelledby="judul-dialog-libur"
      slotProps={{ paper: { component: 'form', noValidate: true, onSubmit: handleSubmit } }}
    >
      <DialogTitle id="judul-dialog-libur">{dasar ? 'Ubah libur nasional' : 'Tambah libur nasional'}</DialogTitle>
      <DialogContent>
        {galat ? <Alert severity="error" sx={{ mb: 1 }}>{galat}</Alert> : null}
        <Box sx={{ mt: -1 }}>
          <IsianLibur isian={isian} galatBidang={galatBidang} onUbahBidang={ubah} tata="dialog" />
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

DialogLibur.propTypes = {
  libur: PropTypes.object,
  awal: PropTypes.shape({ tanggal: PropTypes.string }),
  mengirim: PropTypes.bool,
  terkunci: PropTypes.bool,
  galat: PropTypes.string,
  onSimpan: PropTypes.func.isRequired,
  onHapus: PropTypes.func,
  onTutup: PropTypes.func.isRequired,
};

export default DialogLibur;
