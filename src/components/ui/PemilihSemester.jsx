// Pemilih semester rancangan (.wsm): dropdown rancangan yang sama dengan dasbor admin (butuh tema desain KerangkaAdmin),
// selebar 256 (ponsel penuh), pilihan 44, di dalam `.ui`. Datanya dari `useSemesterTerpilih`.
import PropTypes from 'prop-types';
import Dropdown from '../../apps/admin-sekolah/dasbor/umum/Dropdown.jsx';
import { PONSEL } from '../../apps/admin-sekolah/dasbor/umum/layar.js';
import { labelSemester } from '../perangkat-ajar/useSemesterTerpilih.js';

const gayaTombol = (t) => ({ '&:hover': { background: t.admin.warna.kertas }, [PONSEL]: { minHeight: 44 } });

const labelPilihanSemester = (s) => `${labelSemester(s)}${s.is_aktif ? ' (Aktif)' : ''}`;

const PemilihSemester = ({ options, value, onChange, isLoading = false, id = 'pilih-semester' }) => {
  const terpilih = options.find((s) => s.id === value);
  let teks = 'Pilih semester';
  if (isLoading) teks = 'Memuat semester...';
  else if (terpilih) teks = labelPilihanSemester(terpilih);
  return (
    <div className="wsm">
      <Dropdown
        id={id}
        label="Pilih semester"
        teks={teks}
        opsi={options.map((s) => ({ nilai: String(s.id), teks: labelPilihanSemester(s), dipilih: s.id === value }))}
        onPilih={(nilai) => onChange(options.find((s) => String(s.id) === nilai)?.id)}
        abaikanPilihUlang
        nonaktif={isLoading || options.length === 0}
        sxTombol={gayaTombol}
        tinggiOpsi={44}
      />
    </div>
  );
};

PemilihSemester.propTypes = {
  options: PropTypes.array.isRequired,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onChange: PropTypes.func.isRequired,
  isLoading: PropTypes.bool,
  id: PropTypes.string,
};

export default PemilihSemester;
