// Kartu rancangan (.kt): kepala, isi atau keadaan memuat dan gagal, lalu kaki "Diperbarui" dengan tautannya.
import PropTypes from 'prop-types';
import './kx2.css';

/** Galat di dalam kartu (.kx-er). `onUlang` kosong = tanpa tombol. */
export const GalatKp = ({ judul, pesan, onUlang }) => (
  <div className="kx-er" role="alert">
    <div><b>{judul}</b>{pesan}</div>
    {onUlang && <button type="button" className="bt" onClick={onUlang}>Coba lagi</button>}
  </div>
);
GalatKp.propTypes = { judul: PropTypes.string.isRequired, pesan: PropTypes.string, onUlang: PropTypes.func };

/** Pembaruan yang gagal tidak menyajikan angka lama diam-diam. */
export const PESAN_TERSIMPAN = 'Pembaruan terakhir gagal, angka di bawah hasil tersimpan sebelumnya.';

const Kartu = ({ judul, sub, kanan, kelas = '', memuat = false, galat = '', adaData = false, onUlang, tinggiMuat = 150, kaki, children }) => (
  <section className={`kt ${kelas}`.trim()} aria-label={judul} aria-busy={memuat || undefined}>
    <div className="kx-hd">
      <div>
        <h2>{judul}</h2>
        {sub && <p className="kx-sb">{sub}</p>}
      </div>
      {kanan}
    </div>
    {memuat && <span className="sk" style={{ height: tinggiMuat, borderRadius: 12 }} />}
    {!memuat && galat && <GalatKp judul={`${judul} belum bisa dimuat`} pesan={galat} onUlang={onUlang} />}
    {!memuat && galat && adaData && <p className="kx-fo" role="status">{PESAN_TERSIMPAN}</p>}
    {!memuat && (!galat || adaData) && children}
    {!memuat && kaki}
  </section>
);

Kartu.propTypes = {
  judul: PropTypes.string.isRequired,
  sub: PropTypes.node,
  kanan: PropTypes.node,
  kelas: PropTypes.string,
  memuat: PropTypes.bool,
  galat: PropTypes.string,
  adaData: PropTypes.bool,
  onUlang: PropTypes.func,
  tinggiMuat: PropTypes.number,
  kaki: PropTypes.node,
  children: PropTypes.node,
};

export default Kartu;
