// Bilah simpan di bawah lembar (rancangan .tg-kaki). Menempel hanya bila ada perubahan. Dengan `children` menjadi kaki
// formulir: selalu menempel dan tombolnya milik pemakai.
import PropTypes from 'prop-types';
import './komponen.css';

const BilahSimpan = ({
  jumlah = 0, onSimpan, onBatal, mengirim = false, mati = false, ket = '', satuan = 'murid', teksSimpan = 'Simpan nilai', children,
}) => {
  if (children) return <div className="bs bs-form">{children}</div>;
  const ada = jumlah > 0;
  return (
    <div className={ada ? 'bs bs-ada' : 'bs'}>
      <span className="bs-ket" aria-live="polite">{ada ? `${jumlah} ${satuan} belum disimpan` : ket}</span>
      {ada && onBatal && <button type="button" className="btn-t" disabled={mengirim} onClick={onBatal}>Batalkan</button>}
      <button type="button" className="btn-p" data-kn-simpan="" disabled={!ada || mengirim || mati} onClick={onSimpan}>
        {mengirim ? 'Menyimpan...' : teksSimpan}
      </button>
    </div>
  );
};

BilahSimpan.propTypes = {
  jumlah: PropTypes.number,
  onSimpan: PropTypes.func,
  onBatal: PropTypes.func,
  mengirim: PropTypes.bool,
  mati: PropTypes.bool,
  ket: PropTypes.string,
  satuan: PropTypes.string,
  teksSimpan: PropTypes.string,
  children: PropTypes.node,
};

export default BilahSimpan;
