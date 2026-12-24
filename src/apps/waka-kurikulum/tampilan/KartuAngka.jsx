// Kartu angka rancangan Waka (.bm-k): dipakai Beban Mengajar dan Cakupan TP. Dengan `onLihat` kartu bisa diketuk (hanya bila
// angkanya lebih dari nol); `tekan` membuatnya tombol saringan dua keadaan.
import PropTypes from 'prop-types';
import KeteranganSumber from '../../../components/ui/KeteranganSumber.jsx';
import Ikon from './IkonWaka.jsx';
import './kartuAngka.css';

const KartuAngka = ({ label, angka, keterangan, onLihat, info, tekan }) => {
  const isi = (
    <>
      <span className="bm-kl">{label}</span>
      <b>{angka ?? '-'}</b>
      <small>{keterangan}</small>
    </>
  );
  if (onLihat && (angka > 0 || tekan)) {
    return (
      <button type="button" className="bm-k" onClick={onLihat} aria-pressed={tekan}>
        {isi}
        <span className="bm-lh">
          {tekan ? 'Semua' : 'Lihat'}
          {!tekan && <Ikon nama="kanan" s={14} w={2} />}
        </span>
      </button>
    );
  }
  return (
    <div className="bm-k">
      {isi}
      {info && <KeteranganSumber judul={label} teks={info} />}
    </div>
  );
};
KartuAngka.propTypes = {
  label: PropTypes.string.isRequired, angka: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  keterangan: PropTypes.string.isRequired, onLihat: PropTypes.func, info: PropTypes.string, tekan: PropTypes.bool,
};

export default KartuAngka;
