// Ringkasan di atas daftar (rancangan `phSum`): jumlah murid dan status tindak lanjutnya. Hanya hitungan, tanpa nama.
// Ubinnya bukan tombol: daftar tidak bisa disaring menurut status di server.
import PropTypes from 'prop-types';
import Ikon from '../desain/Ikon.jsx';
import '../desain/kx2.css';
import '../desain/kh.css';

const tulis = (nilai) => (Number.isFinite(nilai) ? nilai.toLocaleString('id-ID') : '-');
const R = 30;
const KELILING = 2 * Math.PI * R;

const UBIN = [
  ['belum', 'Belum ditindaklanjuti', 'clock', 'terlambat'],
  ['diteruskan', 'Diteruskan ke wali kelas', 'right', 'izin'],
  ['selesai', 'Selesai', 'okc', 'sakit'],
  ['ganda', 'Ada di 2 daftar atau lebih', 'users', 'alpa'],
];

const Kalimat = ({ h }) => {
  if (h.total === 0) return 'Tidak ada yang perlu ditindaklanjuti';
  const bagian = [];
  if (h.persenDitangani !== null) bagian.push(`${h.persenDitangani}% sudah diteruskan atau selesai`);
  if (h.bk > 0) bagian.push(`${tulis(h.bk)} diteruskan ke BK`);
  return bagian.join(', ') || 'Status tindak lanjut belum tersedia';
};

const RingkasanHitungan = ({ hitungan: h, totalMurid = null }) => (
  <div className="kh-sp va">
    <div className="kh-hero on">
      <svg className="kh-rg" width="76" height="76" viewBox="0 0 76 76" aria-hidden="true">
        <circle cx="38" cy="38" r={R} fill="none" stroke="var(--m100)" strokeWidth="8" />
        {h.persenDitangani > 0 && <circle cx="38" cy="38" r={R} fill="none" stroke="var(--m500)" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${KELILING * ((h.persenDitangani ?? 0) / 100)} ${KELILING}`} transform="rotate(-90 38 38)" />}
      </svg>
      <span className="tx">
        <small>Murid perlu perhatian</small>
        <b>{tulis(h.total)}<em>{Number.isFinite(totalMurid) && totalMurid >= h.total ? ` dari ${tulis(totalMurid)} murid` : ' murid'}</em></b>
        <span><Kalimat h={h} /></span>
      </span>
    </div>
    <div className="kh-side">
      {UBIN.map(([kunci, label, ikon, nada]) => (
        <div className="kh-it" key={kunci}>
          <span className="kh-ti" style={{ background: `var(--${nada}-l)`, color: `var(--${nada}-t)` }}><Ikon nama={ikon} s={18} w={1.9} /></span>
          <span className="tx"><small>{label}</small><b>{tulis(h[kunci])}</b></span>
        </div>
      ))}
    </div>
  </div>
);

Kalimat.propTypes = { h: PropTypes.object.isRequired };
RingkasanHitungan.propTypes = { hitungan: PropTypes.object.isRequired, totalMurid: PropTypes.number };

export default RingkasanHitungan;
