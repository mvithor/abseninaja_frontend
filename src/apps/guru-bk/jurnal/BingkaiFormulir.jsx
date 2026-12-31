import PropTypes from 'prop-types';
import DialogBk from '../tampilan/DialogBk';
import HalamanBk from '../tampilan/HalamanBk';
import KepalaHalamanBk from '../tampilan/KepalaHalamanBk';

/**
 * Dialog formulir catatan (rancangan #jr-dlg). Di Jurnal Harian (`tertanam`) dialog dibuka di atas daftar; lewat alamat
 * /tambah dan /edit/:id ia berdiri di atas kepala halaman Jurnal Harian.
 */
const BingkaiFormulir = ({ tertanam = false, judulPeramban, judul, keterangan, sibuk = false, onTutup, children }) => {
  const dialog = (
    <DialogBk
      open
      lebar={640}
      tanpaBatal
      judul={judul}
      keterangan={keterangan}
      sibuk={sibuk}
      // Klik di luar dialog tidak menutupnya: ketikan catatan tidak boleh hilang tanpa sengaja.
      onClose={(_e, alasan) => alasan !== 'backdropClick' && onTutup()}
    >
      {children}
    </DialogBk>
  );
  if (tertanam) return dialog;
  return (
    <HalamanBk judulPeramban={judulPeramban} keterangan="Jurnal harian penanganan murid">
      <KepalaHalamanBk judul="Jurnal Harian" sub="Catatan penanganan murid oleh guru BK" rahasia />
      {dialog}
    </HalamanBk>
  );
};

BingkaiFormulir.propTypes = {
  tertanam: PropTypes.bool,
  judulPeramban: PropTypes.string.isRequired,
  judul: PropTypes.string.isRequired,
  keterangan: PropTypes.string,
  sibuk: PropTypes.bool,
  onTutup: PropTypes.func.isRequired,
  children: PropTypes.node,
};

export default BingkaiFormulir;
