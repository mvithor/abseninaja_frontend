// Keadaan galat dan luring halaman Presensi (kartu ps-er). "Coba lagi" nonaktif selama sedang mengambil, dan sesudah 429
// sampai tenggat Retry-After bacaan itu habis.
import PropTypes from 'prop-types';
import useSisaTenggatPresensi from 'src/apps/presensi-pegawai/useSisaTenggatPresensi';
import { PESAN_FITUR_MATI } from 'src/apps/presensi-pegawai/aturanPresensi';
import { TiGuru } from '../desain/IkonGuru';

/** Muatan terjeda karena perangkat luring: tanpa tombol, TanStack melanjutkannya sendiri saat tersambung. */
export const LuringPresensi = () => (
  <div className="ps-er" role="status">
    <TiGuru nama="alt" s={22} />
    <div>
      <b>Sedang luring</b>
      <span>Data presensi dimuat sendiri saat tersambung lagi.</span>
    </div>
  </div>
);

const GalatPresensi = ({ galat, judul, onUlang, mengulang = false, onMasukUlang }) => {
  const sisa = useSisaTenggatPresensi(galat?.cakupanTenggat);
  const fiturMati = Boolean(galat?.fiturMati);
  return (
    <div className="ps-er" role="alert">
      <TiGuru nama="alt" s={22} />
      <div>
        <b>{fiturMati ? PESAN_FITUR_MATI : judul}</b>
        <span>{galat?.pesanPengguna ?? 'Periksa koneksi internet, lalu coba lagi.'}</span>
      </div>
      {galat?.perluMasukUlang && <button type="button" className="btn-s" onClick={onMasukUlang}>Masuk kembali</button>}
      {!galat?.perluMasukUlang && !fiturMati && (
        <button type="button" className="btn-s" onClick={onUlang} disabled={mengulang || sisa > 0}>
          {sisa > 0 ? `Coba lagi dalam ${sisa} detik` : 'Coba lagi'}
        </button>
      )}
    </div>
  );
};

GalatPresensi.propTypes = {
  galat: PropTypes.object, judul: PropTypes.string.isRequired, onUlang: PropTypes.func.isRequired, mengulang: PropTypes.bool,
  onMasukUlang: PropTypes.func.isRequired,
};

export default GalatPresensi;
