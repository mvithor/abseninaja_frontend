// Pilihan bulan: tombol berbentuk isian ("Desember 2026" atau "Semua bulan") yang membuka panel bulan. `nilai` 'YYYY-MM'
// atau '' (semua bulan, bila `bisaSemua`). `keterangan(ym)` mengisi teks kecil tiap bulan; dihitung dari data yang sudah
// dimuat, jangan satu permintaan per bulan.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { IconCalendar } from '@tabler/icons-react';
import { VARIABEL } from '../../../theme/admin/variabel.js';
import { namaBulanTahun } from './aturanPemilih.js';
import { tanggalKeYMD } from './formatPemilih.js';
import PanelBulan from './PanelBulan.jsx';
import PanelTempel from './PanelTempel.jsx';

const PemilihBulan = ({
  nilai = '', onChange, min, max, nonaktif, keterangan, bisaSemua = false, label = 'Bulan', disabled = false, className = '', id,
}) => {
  const [jangkar, setJangkar] = useState(null);
  const teks = nilai ? namaBulanTahun(nilai) : bisaSemua ? 'Semua bulan' : 'Pilih bulan';
  return (
    <>
      <button
        type="button"
        id={id}
        className={`pm-f ${className}`.trim()}
        style={VARIABEL}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={Boolean(jangkar)}
        aria-label={`${label}: ${teks}`}
        onClick={(e) => setJangkar(e.currentTarget)}
      >
        <span>{teks}</span>
        <IconCalendar size={18} stroke={1.8} aria-hidden="true" />
      </button>
      {jangkar && (
        <PanelTempel jangkar={jangkar} tinggi={290} lebar label="Pilih bulan" onTutup={() => setJangkar(null)}>
          <PanelBulan
            nilai={nilai}
            min={min}
            max={max}
            nonaktif={nonaktif}
            keterangan={keterangan}
            bisaSemua={bisaSemua}
            bulanIni={tanggalKeYMD(new Date()).slice(0, 7)}
            onPilih={(ym) => { setJangkar(null); onChange(ym); }}
          />
        </PanelTempel>
      )}
    </>
  );
};

PemilihBulan.propTypes = {
  nilai: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  min: PropTypes.string,
  max: PropTypes.string,
  nonaktif: PropTypes.func,
  keterangan: PropTypes.func,
  bisaSemua: PropTypes.bool,
  label: PropTypes.string,
  disabled: PropTypes.bool,
  className: PropTypes.string,
  id: PropTypes.string,
};

export default PemilihBulan;
