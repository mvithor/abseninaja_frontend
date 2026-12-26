// Kartu "Rincian": baris tab dan panelnya. Isi panel diberikan halaman.
import PropTypes from 'prop-types';
import { geserRadio } from '../../kepala-sekolah/laporan/kalender/papanKetik.js';
import { RINCIAN } from './aturanLapkal.js';

const KartuRincian = ({ tab, onTab, children }) => (
  <section className="kt lk-c">
    <div className="lk-hd">
      <div>
        <h2>Rincian</h2>
        <p>Angka di balik kalender.</p>
      </div>
    </div>
    <div className="lk-tabs" role="tablist" aria-label="Rincian" onKeyDown={geserRadio}>
      {RINCIAN.map((r) => (
        <button
          key={r.nilai}
          type="button"
          role="tab"
          id={`lk-dt-${r.nilai}`}
          aria-selected={tab === r.nilai}
          aria-controls="lk-dtp"
          tabIndex={tab === r.nilai ? 0 : -1}
          onClick={() => onTab(r.nilai)}
        >
          {r.label}
        </button>
      ))}
    </div>
    <div role="tabpanel" id="lk-dtp" aria-labelledby={`lk-dt-${tab}`}>{children}</div>
  </section>
);

KartuRincian.propTypes = { tab: PropTypes.string.isRequired, onTab: PropTypes.func.isRequired, children: PropTypes.node };

export default KartuRincian;
