// Garis kecil di bawah angka (rancangan `spk`): 2 sampai 7 titik, hanya hiasan karena angkanya ada di atasnya.
import PropTypes from 'prop-types';

const L = 200;
const T = 40;

const GarisMini = ({ nilai, judul = null }) => {
  if (nilai.length < 2) return null;
  let bawah = Math.min(...nilai);
  let atas = Math.max(...nilai);
  if (atas - bawah < 0.5) { atas += 0.5; bawah -= 0.5; }
  const titik = nilai.map((v, i) => `${(3 + (i * (L - 6)) / (nilai.length - 1)).toFixed(1)} ${(T - 5 - ((v - bawah) / (atas - bawah)) * (T - 12)).toFixed(1)}`);
  const garis = titik.join('L');
  return (
    <svg className="kx-spk" viewBox={`0 0 ${L} ${T}`} preserveAspectRatio="none" aria-hidden="true">
      {judul && <title>{judul}</title>}
      <path d={`M${garis}L${titik.at(-1).split(' ')[0]} ${T}L3 ${T}Z`} fill="var(--m100)" opacity=".7" />
      <path d={`M${garis}`} fill="none" stroke="var(--m500)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
};
GarisMini.propTypes = { nilai: PropTypes.arrayOf(PropTypes.number).isRequired, judul: PropTypes.string };

export default GarisMini;
