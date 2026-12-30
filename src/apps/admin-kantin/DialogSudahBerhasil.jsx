import PropTypes from 'prop-types';
import DialogPilihanUang from './DialogPilihanUang';

/** Isi berlingkup sama sudah tercatat: tidak ada transaksi baru sebelum petugas memilih. */
const DialogSudahBerhasil = ({ mutasi: { pilihan, tutupPilihan, kirimBaru } }) => (
  <DialogPilihanUang
    buka={Boolean(pilihan)}
    judul="Sudah ada catatan dengan isi yang sama"
    pesan={pilihan?.pesan}
    labelAman="Periksa riwayat dulu"
    onAman={tutupPilihan}
    labelLain={pilihan?.labelBaru || 'Kirim sebagai transaksi baru'}
    onLain={kirimBaru}
  />
);

DialogSudahBerhasil.propTypes = {
  mutasi: PropTypes.shape({
    pilihan: PropTypes.shape({ pesan: PropTypes.string, labelBaru: PropTypes.string }),
    tutupPilihan: PropTypes.func.isRequired,
    kirimBaru: PropTypes.func.isRequired,
  }).isRequired,
};

export default DialogSudahBerhasil;
