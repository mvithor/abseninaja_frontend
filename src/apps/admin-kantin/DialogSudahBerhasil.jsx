import PropTypes from 'prop-types';
import DialogPilihanUang from './DialogPilihanUang';

/** Ada catatan atau percobaan lain dengan isi berlingkup sama: tidak ada transaksi baru sebelum petugas memilih. */
const DialogSudahBerhasil = ({ mutasi: { pilihan, tutupPilihan, kirimBaru } }) => (
  <DialogPilihanUang
    buka={Boolean(pilihan)}
    judul="Sudah ada kiriman dengan isi yang sama"
    pesan={pilihan?.pesan}
    rincian={pilihan?.rincian}
    labelAman="Periksa riwayat dulu"
    onAman={tutupPilihan}
    labelLain={pilihan?.labelBaru || 'Kirim sebagai transaksi baru'}
    onLain={kirimBaru}
    tambahan={pilihan?.kirimUlang}
  />
);

DialogSudahBerhasil.propTypes = {
  mutasi: PropTypes.shape({
    pilihan: PropTypes.shape({ pesan: PropTypes.string, labelBaru: PropTypes.string, rincian: PropTypes.array, kirimUlang: PropTypes.array }),
    tutupPilihan: PropTypes.func.isRequired,
    kirimBaru: PropTypes.func.isRequired,
  }).isRequired,
};

export default DialogSudahBerhasil;
