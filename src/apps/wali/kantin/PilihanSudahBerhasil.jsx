// Isi yang sama sudah berhasil saat halaman ditinggalkan: tidak ada yang terkirim sebelum wali memilih.
import PropTypes from 'prop-types';
import { IconInfoCircle } from '@tabler/icons-react';
import DialogWali from 'src/apps/wali/prestasi/DialogWali';

const PilihanSudahBerhasil = ({ mutasi: { pilihan, tutupPilihan, kirimBaru } }) => (pilihan ? (
  <DialogWali
    buka
    onTutup={tutupPilihan}
    ikon={IconInfoCircle}
    judul="Kiriman yang sama sudah berhasil tadi"
    kaki={(
      <>
        <button type="button" className="btn-t" onClick={kirimBaru}>{pilihan.labelBaru}</button>
        <button type="button" className="btn-p" onClick={tutupPilihan}>Periksa daftar dulu</button>
      </>
    )}
  >
    <p className="knpesan" role="alert">{pilihan.pesan}</p>
  </DialogWali>
) : null);

PilihanSudahBerhasil.propTypes = {
  mutasi: PropTypes.shape({
    pilihan: PropTypes.shape({ pesan: PropTypes.string, labelBaru: PropTypes.string }),
    tutupPilihan: PropTypes.func.isRequired,
    kirimBaru: PropTypes.func.isRequired,
  }).isRequired,
};

export default PilihanSudahBerhasil;
