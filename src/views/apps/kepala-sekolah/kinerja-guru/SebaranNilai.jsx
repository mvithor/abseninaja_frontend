// Nilai rata-rata gabungan sekolah dan sebarannya (rancangan `kgDist`), dari meta peringkat: seluruh guru, tanpa nama.
import PropTypes from 'prop-types';
import 'src/apps/kepala-sekolah/desain/kg.css';

const SebaranNilai = ({ gabungan }) => {
  const { rata, pita } = gabungan;
  if (rata === null && !pita) return null;
  return (
    <div className="kg-dist">
      <div className="kg-dv">
        <b>{rata === null ? '-' : rata.toLocaleString('id-ID')}</b>
        <span>nilai rata-rata gabungan dari 100</span>
      </div>
      {pita && (
        <>
          {pita.some((p) => p.jumlah > 0) && (
            <div className="kg-seg" aria-hidden="true">
              {pita.map((p) => <i key={p.kunci} style={{ flex: Math.max(p.jumlah ?? 0, 0.4), background: `var(--${p.nada})` }} />)}
            </div>
          )}
          <div className="kg-dl">
            {pita.map((p) => (
              <span key={p.kunci}><b>{p.jumlah ?? '-'}</b><span>{p.label}<small>{p.ket}</small></span></span>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

SebaranNilai.propTypes = { gabungan: PropTypes.shape({ rata: PropTypes.number, pita: PropTypes.array }).isRequired };

export default SebaranNilai;
