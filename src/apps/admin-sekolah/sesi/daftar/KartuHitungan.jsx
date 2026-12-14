// Empat kartu hitungan yang sekaligus menyaring status (.sx-tls). Dihitung dari sesi sesudah saringan kelas, guru, mapel.
import PropTypes from 'prop-types';
import { IconCircleCheck, IconClock } from '@tabler/icons-react';
import { formatAngka } from '../../dasbor/sumber/muat.js';
import IkonBerlangsung from './IkonBerlangsung.jsx';
import { KARTU, keteranganKartu, pilihKartu } from './aturanDaftar.js';

const IKON = { berlangsung: IkonBerlangsung, belum_diisi: IconClock, sudah_diisi: IconCircleCheck, belum_mulai: IconClock };

const KartuHitungan = ({ hitung, status, hariIni, onStatus }) => (
  <div className="sx-tls" role="group" aria-label="Hitungan sesi. Tekan untuk menyaring.">
    {KARTU.map((k) => {
      const Ikon = IKON[k.status];
      return (
        <button
          type="button"
          key={k.status}
          className={`sx-tl sx-tl-${k.status}`}
          aria-pressed={status === k.status}
          onClick={() => onStatus(pilihKartu(status, k.status))}
        >
          <span className="sx-tl-l"><Ikon size={16} stroke={1.9} />{k.label}</span>
          <span className="sx-tl-n">{formatAngka(hitung[k.status])}</span>
          <span className="sx-tl-c">{keteranganKartu(k.status, hariIni)}</span>
        </button>
      );
    })}
  </div>
);

KartuHitungan.propTypes = {
  hitung: PropTypes.objectOf(PropTypes.number).isRequired,
  status: PropTypes.string.isRequired,
  hariIni: PropTypes.bool.isRequired,
  onStatus: PropTypes.func.isRequired,
};

export default KartuHitungan;
