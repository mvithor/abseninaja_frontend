import PropTypes from 'prop-types';
import DialogPilihanUang from './DialogPilihanUang';

/** Isi yang sama sudah berhasil saat halaman ditinggalkan: tidak ada yang terkirim sebelum petugas memilih. */
const DialogSudahBerhasil = ({ mutasi: { pilihan, tutupPilihan, kirimBaru } }) => (
  <DialogPilihanUang
    buka={Boolean(pilihan)}
    judul="Kiriman yang sama sudah berhasil tadi"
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
