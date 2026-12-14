// Angka satu tanggal (rancangan .kh-sp): hadir dengan lingkaran dan empat status. Tiap tombol mengurutkan tabel per kelas.
import PropTypes from 'prop-types';
import Ikon from '../desain/Ikon.jsx';
import '../desain/kx2.css';
import '../desain/kh.css';

const tulis = (nilai) => (Number.isFinite(nilai) ? nilai.toLocaleString('id-ID') : '-');
const R = 30;
const KELILING = 2 * Math.PI * R;

const UBIN = [
  ['terlambat', 'Terlambat', 'clock', 'terlambat'],
  ['sakit', 'Sakit', 'alc', 'sakit'],
  ['izin', 'Izin', 'cal', 'izin'],
  ['alpa', 'Tanpa ket.', 'alc', 'alpa'],
];

const RingkasanMurid = ({ jumlah, urut, onUrut }) => (
  <>
    <div className="kh-sp va" aria-label="Urutkan kelas menurut status">
      <button type="button" className="kh-hero" aria-pressed={urut === 'persen'} onClick={() => onUrut('persen')}>
        <svg className="kh-rg" width="76" height="76" viewBox="0 0 76 76" aria-hidden="true">
          <circle cx="38" cy="38" r={R} fill="none" stroke="var(--m100)" strokeWidth="8" />
          {jumlah.persen > 0 && <circle cx="38" cy="38" r={R} fill="none" stroke="var(--m500)" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${KELILING * ((jumlah.persen ?? 0) / 100)} ${KELILING}`} transform="rotate(-90 38 38)" />}
        </svg>
        <span className="tx">
          <small>Murid hadir</small>
          <b>{tulis(jumlah.hadir)}<em>{` dari ${tulis(jumlah.wajib)}`}</em></b>
          <span>
            {jumlah.persen === null
              ? 'Belum ada data kehadiran'
              : `${jumlah.persen.toLocaleString('id-ID')}% hadir${jumlah.terlambat === null ? '' : `, ${tulis(jumlah.terlambat)} di antaranya terlambat`}`}
            {jumlah.belum > 0 && `, ${tulis(jumlah.belum)} belum tercatat`}
          </span>
        </span>
      </button>
      <div className="kh-side">
        {UBIN.map(([kunci, label, ikon, nada]) => (
          <button type="button" className="kh-it" key={kunci} aria-pressed={urut === kunci} onClick={() => onUrut(kunci)}>
            <span className="kh-ti" style={{ background: `var(--${nada}-l)`, color: `var(--${nada}-t)` }}><Ikon nama={ikon} s={18} w={1.9} /></span>
            <span className="tx"><small>{label}</small><b>{tulis(jumlah[kunci])}</b></span>
          </button>
        ))}
      </div>
    </div>
    {jumlah.tanpa > 0 && jumlah.wajib !== null && <p className="kx-fo" role="status">{`Belum termasuk ${jumlah.tanpa} kelas tanpa data.`}</p>}
    {jumlah.libur > 0 && <p className="kx-fo">{`${jumlah.libur} kelas libur, tidak ikut dihitung.`}</p>}
  </>
);

RingkasanMurid.propTypes = { jumlah: PropTypes.object.isRequired, urut: PropTypes.string.isRequired, onUrut: PropTypes.func.isRequired };

export default RingkasanMurid;
