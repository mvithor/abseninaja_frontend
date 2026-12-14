// Sisi daftar (rancangan `phKelas` dan `phPola`): kelas terbanyak dan pola hari tanpa keterangan. Hanya hitungan.
import PropTypes from 'prop-types';
import '../desain/ph.css';

const SisiPerhatian = ({ hitungan: h }) => {
  const terbanyak = Math.max(1, ...h.kelas.map((k) => k.jumlah ?? 0));
  const tertinggi = Math.max(1, ...h.pola.map((p) => p.jumlah ?? 0));
  return (
    <div className="ph-side">
      <section className="kt ph-in">
        <div className="kx-hd"><div><h2>Kelas terbanyak</h2><p className="kx-sb">Murid perlu perhatian per kelas, untuk bahan koordinasi wali kelas.</p></div></div>
        {h.kelas.length === 0 ? <p className="kx-fo">Belum ada data.</p> : (
          <ul className="ph-bl">
            {h.kelas.slice(0, 5).map((k) => (
              <li key={k.kunci}>
                <span className="l">{k.kelas}</span>
                <span className="bar"><i style={{ width: `${((k.jumlah ?? 0) / terbanyak) * 100}%` }} /></span>
                <b>{k.jumlah ?? '-'}</b>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="kt ph-in">
        <div className="kx-hd"><div><h2>Pola hari tidak masuk</h2><p className="kx-sb">Jumlah kejadian tanpa keterangan menurut hari, seluruh murid.</p></div></div>
        {h.pola.length === 0 ? <p className="kx-fo">Belum ada data.</p> : (
          <div className="ph-wd">
            {h.pola.map((p) => (
              <div className={`c${p.hari === h.puncak?.hari ? ' on' : ''}`} key={p.hari}>
                <b>{p.jumlah ?? '-'}</b>
                <span className="b"><i style={{ height: `${p.jumlah ? Math.max(6, (p.jumlah / tertinggi) * 100) : 0}%` }} /></span>
                <small>{p.nama.slice(0, 3)}</small>
              </div>
            ))}
          </div>
        )}
        {h.puncak && <p className="kx-fo ph-note">{`${h.puncak.nama} paling banyak: ${h.puncak.jumlah} kejadian${h.hariPola === null ? '' : ` dalam ${h.hariPola} hari sekolah`}.`}</p>}
      </section>
    </div>
  );
};

SisiPerhatian.propTypes = { hitungan: PropTypes.object.isRequired };

export default SisiPerhatian;
