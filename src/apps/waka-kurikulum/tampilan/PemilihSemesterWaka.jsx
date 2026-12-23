// Pemilih semester rancangan (.wsm): dropdown rancangan yang sama dengan dasbor admin, selebar 256 (ponsel penuh),
// pilihan 44. Datanya dari `useSemesterTerpilih`.
import PropTypes from 'prop-types';
import Dropdown from '../../admin-sekolah/dasbor/umum/Dropdown.jsx';
import { PONSEL } from '../../admin-sekolah/dasbor/umum/layar.js';
import { labelSemester } from '../../../components/perangkat-ajar/useSemesterTerpilih.js';

const gayaTombol = (t) => ({ '&:hover': { background: t.admin.warna.kertas }, [PONSEL]: { minHeight: 44 } });

const labelPilihanSemester = (s) => `${labelSemester(s)}${s.is_aktif ? ' (Aktif)' : ''}`;

const PemilihSemesterWaka = ({ options, value, onChange, isLoading = false }) => {
  const terpilih = options.find((s) => s.id === value);
  let teks = 'Pilih semester';
  if (isLoading) teks = 'Memuat semester...';
  else if (terpilih) teks = labelPilihanSemester(terpilih);
  return (
    <div className="wsm">
      <Dropdown
        id="waka-semester"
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

PemilihSemesterWaka.propTypes = {
  options: PropTypes.array.isRequired,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onChange: PropTypes.func.isRequired,
  isLoading: PropTypes.bool,
};

export default PemilihSemesterWaka;
