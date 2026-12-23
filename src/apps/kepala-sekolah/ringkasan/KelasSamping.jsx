// Sisi kartu kelas: donat baik, dipantau, rendah, dan rata-rata hadir per tingkat.
import PropTypes from 'prop-types';
import Ikon from '../desain/Ikon.jsx';

const BAGIAN = [
  { kunci: 'baik', warna: 'var(--m500)', label: 'Baik', ikon: 'okc', nada: 'm', ambang: '90% ke atas' },
  { kunci: 'dipantau', warna: 'var(--terlambat)', label: 'Dipantau', ikon: 'clock', nada: 'w', ambang: '85 sampai 90%' },
  { kunci: 'rendah', warna: 'var(--alpa)', label: 'Rendah', ikon: 'alc', nada: 'r', ambang: 'di bawah 85%' },
];
const KELILING = 2 * Math.PI * 52;
const TEBAL = 13;
const CELAH = 5;

const Donat = ({ donat }) => {
  const total = BAGIAN.reduce((jumlah, b) => jumlah + donat[b.kunci], 0);
  let geser = 0;
  return (
    <div className="kx-dg">
      <svg viewBox="0 0 140 140" width="140" height="140" role="img" aria-label={`${donat.baik} kelas baik, ${donat.dipantau} dipantau, ${donat.rendah} rendah`}>
        <circle cx="70" cy="70" r="52" fill="none" stroke="var(--kp)" strokeWidth={TEBAL} />
        {BAGIAN.map((b) => {
          if (!donat[b.kunci]) return null;
          const panjang = (donat[b.kunci] / total) * KELILING;
          const awal = geser + TEBAL / 2 + CELAH / 2;
          geser += panjang;
          return (
            <circle
              key={b.kunci} cx="70" cy="70" r="52" fill="none" stroke={b.warna} strokeWidth={TEBAL} strokeLinecap="round"
              strokeDasharray={`${Math.max(1, panjang - CELAH - TEBAL).toFixed(1)} ${KELILING.toFixed(1)}`}
              strokeDashoffset={-awal} transform="rotate(-90 70 70)"
            />
          );
        })}
      </svg>
      <div className="cn"><b>{total}</b><span>kelas</span></div>
    </div>
  );
};
Donat.propTypes = { donat: PropTypes.object.isRequired };

const R = 22;
const Cincin = ({ nama, persen }) => (
  <div className="kx-rg">
    <svg viewBox="0 0 56 56" width="64" height="64" aria-hidden="true">
      <circle cx="28" cy="28" r={R} fill="none" stroke="var(--kp)" strokeWidth="6" />
      {persen > 0 && (
        <circle
          cx="28" cy="28" r={R} fill="none" stroke="var(--m500)" strokeWidth="6" strokeLinecap="round"
          strokeDasharray={`${((persen / 100) * 2 * Math.PI * R).toFixed(1)} ${(2 * Math.PI * R).toFixed(1)}`} transform="rotate(-90 28 28)"
        />
      )}
    </svg>
    <b>{`${persen.toLocaleString('id-ID')}%`}</b>
    <span>{`Kelas ${nama}`}</span>
  </div>
);
Cincin.propTypes = { nama: PropTypes.string.isRequired, persen: PropTypes.number.isRequired };

const KelasSamping = ({ kelas }) => (
  <div className="kx-sd">
    <h3>{`Ringkasan ${kelas.semua.length} kelas`}</h3>
    <div className="kx-dn">
      <Donat donat={kelas.donat} />
      <ul className="kx-lgd">
        {BAGIAN.map((b) => (
          <li key={b.kunci}>
            <span className={`ti ${b.nada}`}><Ikon nama={b.ikon} s={16} w={1.9} /></span>
            <span className="tx"><b>{b.label}</b><small>{b.ambang}</small></span>
            <em>{kelas.donat[b.kunci]}</em>
          </li>
        ))}
      </ul>
    </div>
    {kelas.donat.tanpa > 0 && <p className="kx-fo">{`${kelas.donat.tanpa} kelas belum punya data.`}</p>}
    {kelas.donat.libur > 0 && <p className="kx-fo">{`${kelas.donat.libur} kelas libur.`}</p>}
    {kelas.tingkat.some((t) => t.persen !== null) && (
      <>
        <h3>Rata-rata hadir per tingkat</h3>
        <div className="kx-rg3">{kelas.tingkat.filter((t) => t.persen !== null).map((t) => <Cincin key={t.id} nama={t.nama} persen={t.persen} />)}</div>
      </>
    )}
  </div>
);
KelasSamping.propTypes = { kelas: PropTypes.object.isRequired };

export default KelasSamping;
