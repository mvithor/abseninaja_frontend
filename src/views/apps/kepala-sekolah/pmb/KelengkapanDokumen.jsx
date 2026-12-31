// Kartu "Kelengkapan per jenis dokumen" (rancangan pmDocCard): bilah bersegmen disetujui, menunggu, perlu perbaikan, belum diunggah.
import PropTypes from 'prop-types';
import Kartu from 'src/apps/kepala-sekolah/desain/Kartu';
import 'src/apps/kepala-sekolah/desain/pm.css';

const WARNA = { disetujui: 'var(--hadir)', menunggu: 'var(--terlambat)', perbaikan: 'var(--alpa)', belum: 'var(--gr)' };
const WARNA_TEKS = { menunggu: 'var(--terlambat-t)', perbaikan: 'var(--alpa-t)', belum: 'var(--t7)' };

const KelengkapanDokumen = ({ dokumen }) => (
  <Kartu
    judul="Kelengkapan per jenis dokumen"
    sub="Berapa yang sudah disetujui, menunggu, perlu perbaikan, dan belum diunggah."
    kelas="pm-card"
  >
    <ul className="pm-dr">
      {dokumen.map((d) => (
        <li key={d.jenis}>
          <span className="nm"><b>{d.label}</b><small>{d.ringkas}</small></span>
          <span className="pm-sb" role="img" aria-label={d.bagian.map((b) => `${b.label} ${b.n}`).join(', ')}>
            {d.bagian.filter((b) => b.n > 0).map((b) => (
              <i key={b.kunci} style={{ flex: b.n, background: WARNA[b.kunci] }} title={`${b.label} ${b.n} (${Math.round((b.n / d.total) * 100)}%)`} />
            ))}
          </span>
          <span className="ex">
            {d.tambahan.map((t) => <span key={t.kunci} style={{ color: WARNA_TEKS[t.kunci] }}><b>{t.n}</b> {t.teks}</span>)}
          </span>
          <span className="v"><b>{d.persen === null ? '-' : `${d.persen}%`}</b></span>
        </li>
      ))}
    </ul>
  </Kartu>
);

KelengkapanDokumen.propTypes = {
  dokumen: PropTypes.arrayOf(PropTypes.shape({
    jenis: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
    label: PropTypes.string.isRequired,
    ringkas: PropTypes.string.isRequired,
    total: PropTypes.number.isRequired,
    persen: PropTypes.number,
    bagian: PropTypes.arrayOf(PropTypes.shape({ kunci: PropTypes.string, label: PropTypes.string, n: PropTypes.number })).isRequired,
    tambahan: PropTypes.arrayOf(PropTypes.shape({ kunci: PropTypes.string, n: PropTypes.number, teks: PropTypes.string })).isRequired,
  })).isRequired,
};

export default KelengkapanDokumen;
