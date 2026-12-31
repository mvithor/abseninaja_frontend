import PropTypes from 'prop-types';
import IkonWaka from '../../tampilan/IkonWaka.jsx';
import { BULAN, HARI_PENDEK, selBulan } from '../aturanTenggat.js';

/** `hariIni` kosong = tanpa penanda hari ini (semester arsip). */
const KalenderTenggat = ({ baris, bulan, terpilih, hariIni, onPilih, onGeser }) => {
  const [tahun, ke] = bulan.split('-').map(Number);
  const { kosong, hari } = selBulan(bulan);
  return (
    <section className="kt tg-kal">
      <div className="tg-bl">
        <button type="button" className="wib" onClick={() => onGeser(-1)} aria-label="Bulan sebelumnya">
          <IkonWaka nama="sblm" w={2} />
        </button>
        <h2 aria-live="polite">{BULAN[ke - 1]} {tahun}</h2>
        <button type="button" className="wib" onClick={() => onGeser(1)} aria-label="Bulan berikutnya">
          <IkonWaka nama="kanan" w={2} />
        </button>
      </div>
      <div className="tg-grid">
        {HARI_PENDEK.map((h) => <span className="tg-hr" aria-hidden="true" key={h}>{h}</span>)}
        {Array.from({ length: kosong }, (_, i) => <span className="tg-h tg-nol" aria-hidden="true" key={`k${i}`} />)}
        {hari.map((tgl, i) => {
          const isi = baris.filter((b) => b.tanggal === tgl);
          const kini = tgl === hariIni;
          const label = `${i + 1} ${BULAN[ke - 1]}${kini ? ', hari ini' : ''}${isi.length ? `, tenggat ${isi.map((b) => b.label).join(' dan ')}` : ''}`;
          return (
            <button
              type="button" key={tgl} aria-pressed={tgl === terpilih} aria-label={label} onClick={() => onPilih(tgl)}
              className={['tg-h', isi.length && 'ada', kini && 'kini'].filter(Boolean).join(' ')}
            >
              <span className="tg-no">{i + 1}</span>
              {/* Warna per tenggat: satu tanggal bisa memuat yang sudah terkunci dan yang masih berjalan. */}
              {isi.length > 0 && <span className="tg-cp">{isi.map((b) => <em key={b.kode} className={`s${b.status}`}>{b.singkat}</em>)}</span>}
            </button>
          );
        })}
      </div>
      <div className="tg-leg">
        <span className="sK">Terkunci</span>
        <span className="sS">Segera (3 hari)</span>
        <span className="sJ">Berjalan</span>
      </div>
    </section>
  );
};

KalenderTenggat.propTypes = {
  baris: PropTypes.array.isRequired,
  bulan: PropTypes.string.isRequired,
  terpilih: PropTypes.string.isRequired,
  hariIni: PropTypes.string,
  onPilih: PropTypes.func.isRequired,
  onGeser: PropTypes.func.isRequired,
};

export default KalenderTenggat;
