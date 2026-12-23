// Dialog Tambah (agenda null) dan Ubah agenda dari kalender. Isian dan aturannya sama dengan halaman form;
// keputusan mengirim, meminta alasan tanggal lampau, dan menutup dialog ada di halaman pemanggil.
import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import { susunBadanAgenda, validasiAgenda } from 'src/apps/agenda-akademik/aturanAgenda';
import {
  PESAN_SASARAN_HILANG, SASARAN_KOSONG, bidangCakupan, buangSasaranHilang, cakupanIsian, isianCakupan, validasiCakupan,
} from 'src/apps/agenda-akademik/aturanCakupan';
import IsianAgenda from '../Form/IsianAgenda';
import PemilihCakupan from '../Form/PemilihCakupan';
import PeringatanBentrok from '../Form/PeringatanBentrok';
import { isianAwalDialog } from './susunKalender';

const DialogAgenda = ({
  agenda = null, awal = null, mengirim = false, terkunci = false, galat = '', sasaran = SASARAN_KOSONG,
  memuatSasaran = false, galatSasaran = '', sasaranHilang = null, onMuatSasaran, onSimpan, onHapus, onTutup,
}) => {
  // Nilai server saat dialog dibuka: penanda `diperbarui_pada` mengikuti ini walau daftar dimuat ulang di belakang.
  const [dasar] = useState(agenda);
  const [isian, setIsian] = useState(() => isianAwalDialog(agenda, awal));
  const [galatBidang, setGalatBidang] = useState({});
  const [cakupan, setCakupan] = useState(() => isianCakupan(agenda));
  const sibuk = mengirim || terkunci;

  // Server menolak sasaran yang sudah dihapus dan daftar segar sudah tiba: kotak centangnya hilang dari pemilih,
  // jadi id-nya dibuang di sini agar simpan berikutnya tidak terus ditolak.
  useEffect(() => {
    if (!sasaranHilang) return;
    setCakupan((lama) => buangSasaranHilang(lama, sasaranHilang.sasaran));
    setGalatBidang((lama) => ({ ...lama, cakupan: PESAN_SASARAN_HILANG }));
  }, [sasaranHilang]);

  const ubah = (bidang) => (nilai) => {
    setIsian((lama) => ({ ...lama, [bidang]: nilai }));
    setGalatBidang((lama) => ({ ...lama, [bidang]: undefined }));
  };

  const ubahCakupan = (pembaru) => {
    setCakupan(pembaru);
    setGalatBidang((lama) => ({ ...lama, cakupan: undefined }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (sibuk) return;
    const salah = validasiAgenda(isian);
    const salahCakupan = validasiCakupan(cakupan, dasar, sasaran);
    if (salahCakupan) salah.cakupan = salahCakupan;
    setGalatBidang(salah);
    if (Object.keys(salah).length > 0) return;
    const badan = { ...susunBadanAgenda(isian, dasar), ...bidangCakupan(cakupan, dasar, sasaran) };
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
          <PemilihCakupan
            cakupan={cakupan}
            sasaran={sasaran}
            memuat={memuatSasaran}
            galat={galatSasaran}
            galatPilihan={galatBidang.cakupan}
            tanpaSasaran={Boolean(dasar?.tanpa_sasaran)}
            onUbah={ubahCakupan}
            onMuatUlang={onMuatSasaran}
          />
        </Box>
      </DialogContent>
      {/* Di luar isi yang menggulir: peringatan harus terlihat saat tombol Simpan ditekan. */}
      <Box sx={{ px: 3, flexShrink: 0, maxHeight: '30vh', overflowY: 'auto' }}>
        <PeringatanBentrok
          mulai={isian.tanggal_mulai}
          selesai={isian.tanggal_selesai}
          cakupan={cakupanIsian(cakupan, sasaran)}
          idSendiri={dasar?.id}
          sasaran={sasaran}
        />
      </Box>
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
  sasaran: PropTypes.shape({ tingkat: PropTypes.array.isRequired }),
  memuatSasaran: PropTypes.bool,
  galatSasaran: PropTypes.string,
  sasaranHilang: PropTypes.shape({ sasaran: PropTypes.shape({ tingkat: PropTypes.array.isRequired }).isRequired }),
  onMuatSasaran: PropTypes.func,
  onSimpan: PropTypes.func.isRequired,
  onHapus: PropTypes.func,
  onTutup: PropTypes.func.isRequired,
};

export default DialogAgenda;
