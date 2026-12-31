import PropTypes from 'prop-types';
import DialogAturUlangSandi from './DialogAturUlangSandi';
import DialogUbahPengguna from './DialogUbahPengguna';
import { jalurSandiPengguna } from './kontrakPengguna';

/**
 * Dua aksi akun pada daftar menu Pengguna. `aksi` = `{ jenis: 'ubah' | 'sandi', akun: { userId, name, email } }` atau null.
 * Sesudah sukses dialog ditutup, lalu `onBerhasil(pesan, jenis)`.
 */
const DialogAksiPengguna = ({ aksi, onTutup, onBerhasil }) => {
  const ubah = aksi?.jenis === 'ubah' ? aksi.akun : null;
  const sandi = aksi?.jenis === 'sandi' ? aksi.akun : null;
  const selesai = (jenis) => (pesan) => {
    onTutup();
    onBerhasil(pesan, jenis);
  };

  return (
    <>
      <DialogUbahPengguna sasaran={ubah} onTutup={onTutup} onBerhasil={selesai('ubah')} />
      <DialogAturUlangSandi
        terbuka={Boolean(sandi)}
        sasaran={sandi}
        jalur={sandi ? jalurSandiPengguna(sandi.userId) : null}
        onTutup={onTutup}
        onBerhasil={selesai('sandi')}
      />
    </>
  );
};

DialogAksiPengguna.propTypes = {
  aksi: PropTypes.shape({ jenis: PropTypes.oneOf(['ubah', 'sandi']), akun: PropTypes.object }),
  onTutup: PropTypes.func.isRequired,
  onBerhasil: PropTypes.func.isRequired,
};

export default DialogAksiPengguna;
