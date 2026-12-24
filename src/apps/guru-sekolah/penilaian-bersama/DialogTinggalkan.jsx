// Konfirmasi sebelum meninggalkan isian yang belum dikirim (dipakai bersama useTahanPergi).
import PropTypes from 'prop-types';
import DialogLaporan from 'src/apps/kepala-sekolah/laporan/DialogLaporan';

const DialogTinggalkan = ({ tahan, keterangan = 'Isian yang belum dikirim akan hilang.' }) => (
  <DialogLaporan
    buka={tahan.ditahan} onTutup={tahan.tetap} judul="Tinggalkan isian?" keterangan={keterangan}
    kaki={(
      <>
        <button type="button" className="btn-s" onClick={tahan.tinggalkan}>Tinggalkan</button>
        <button type="button" className="btn-p" onClick={tahan.tetap}>Tetap di sini</button>
      </>
    )}
  />
);

DialogTinggalkan.propTypes = {
  tahan: PropTypes.shape({ ditahan: PropTypes.bool, tetap: PropTypes.func, tinggalkan: PropTypes.func }).isRequired,
  keterangan: PropTypes.string,
};

export default DialogTinggalkan;
