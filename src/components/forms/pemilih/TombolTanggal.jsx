// Tombol tanggal rancangan (.jm-f) untuk kepala halaman dan isian tanpa MUI: membuka kalender yang sama dengan PemilihTanggal.
// `nilai` 'YYYY-MM-DD' atau ''; `onChange(ymd | '')`. `hariIni` menambah tombol "Hari ini".
import { useState } from 'react';
import PropTypes from 'prop-types';
import { IconCalendar } from '@tabler/icons-react';
import { VARIABEL } from '../../../theme/admin/variabel.js';
import { HARI_PENDEK, teksTanggal } from './aturanPemilih.js';
import { ymdKeTanggal } from './formatPemilih.js';
import PanelKalender from './PanelKalender.jsx';
import PanelTempel from './PanelTempel.jsx';

const TombolTanggal = ({
  nilai = '', onChange, min, max, hariIni, libur, nonaktif, bisaKosong = false, label = 'Tanggal', disabled = false,
  className = '', id, placeholder = 'Pilih tanggal', 'aria-invalid': takSah, children,
}) => {
  const [jangkar, setJangkar] = useState(null);
  const d = ymdKeTanggal(nilai);
  const teks = d ? teksTanggal(nilai) : placeholder;
  return (
    <>
      <button
        type="button"
        id={id}
        className={`pm-f ${className}`.trim()}
        style={VARIABEL}
        disabled={disabled}
        aria-invalid={takSah}
        aria-haspopup="dialog"
        aria-expanded={Boolean(jangkar)}
        aria-label={`${label}: ${teks}`}
        onClick={(e) => setJangkar(e.currentTarget)}
      >
        {children ?? (
          <span>
            {d ? (
              <>
                <i className="pm-hk" style={{ fontStyle: 'normal' }}>{`${HARI_PENDEK[d.getDay()]}, `}</i>
                {teksTanggal(nilai, { tanpaHari: true })}
              </>
            ) : placeholder}
          </span>
        )}
        <IconCalendar size={18} stroke={1.8} aria-hidden="true" />
      </button>
      {jangkar && (
        <PanelTempel jangkar={jangkar} tinggi={330} lebar label="Pilih tanggal" onTutup={() => setJangkar(null)}>
          <PanelKalender
            nilai={d ? nilai : ''}
            min={min}
            max={max}
            hariIni={hariIni}
            libur={libur}
            nonaktif={nonaktif}
            bisaKosong={bisaKosong}
            onPilih={(baru) => { setJangkar(null); onChange(baru); }}
          />
        </PanelTempel>
      )}
    </>
  );
};

TombolTanggal.propTypes = {
  nilai: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  min: PropTypes.string,
  max: PropTypes.string,
  hariIni: PropTypes.string,
  libur: PropTypes.oneOfType([PropTypes.func, PropTypes.array, PropTypes.object]),
  nonaktif: PropTypes.func,
  bisaKosong: PropTypes.bool,
  label: PropTypes.string,
  disabled: PropTypes.bool,
  className: PropTypes.string,
  id: PropTypes.string,
  placeholder: PropTypes.string,
  'aria-invalid': PropTypes.bool,
  children: PropTypes.node,
};

export default TombolTanggal;
