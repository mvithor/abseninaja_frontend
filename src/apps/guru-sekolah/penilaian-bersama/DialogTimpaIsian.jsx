// 409 NILAI_MANUAL_ADA: TP yang dipilih sudah berisi angka yang diketik guru di LAD. Ditimpa hanya bila guru setuju.
import PropTypes from 'prop-types';
import DialogLaporan from 'src/apps/kepala-sekolah/laporan/DialogLaporan';

const DialogTimpaIsian = ({ buka, jumlah = 0, kelas = '', sibuk = false, onTimpa, onBatal }) => (
  <DialogLaporan
    buka={buka} onTutup={onBatal} judul="Timpa isian di LAD?"
    keterangan={`${kelas ? `${kelas}: ` : ''}${jumlah} isian yang diketik di LAD akan diganti angka dari penilaian ini.`}
    kaki={(
      <>
        <button type="button" className="btn-s" disabled={sibuk} onClick={onBatal}>Jangan tautkan</button>
        <button type="button" className="btn-p" disabled={sibuk} onClick={onTimpa}>Timpa dan tautkan</button>
      </>
    )}
  />
);

DialogTimpaIsian.propTypes = {
  buka: PropTypes.bool.isRequired,
  jumlah: PropTypes.number,
  kelas: PropTypes.string,
  sibuk: PropTypes.bool,
  onTimpa: PropTypes.func.isRequired,
  onBatal: PropTypes.func.isRequired,
};

export default DialogTimpaIsian;
