import PropTypes from 'prop-types';
import Dropdown from 'src/apps/admin-sekolah/dasbor/umum/Dropdown';

// Pilihan tunggal dari daftar, memakai dropdown rancangan. Tinggi dan huruf pemicu mengikuti isian `.da .inp`.
const UKURAN_ISIAN = { minHeight: 48, fontSize: 15, '@media (max-width:720px)': { minHeight: 48 } };

const PilihanDaftar = ({ id, label, opsi, nilai, onChange, galat }) => {
  const terpilih = opsi.find((o) => o.kode === nilai);
  return (
    <Dropdown
      id={id}
      label={label}
      teks={terpilih?.label ?? 'Pilih jawaban'}
      opsi={opsi.map((o) => ({ nilai: o.kode, teks: o.label, dipilih: o.kode === nilai }))}
      onPilih={onChange}
      galat={Boolean(galat)}
      sxTombol={UKURAN_ISIAN}
      abaikanPilihUlang
    />
  );
};

PilihanDaftar.propTypes = {
  id: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  opsi: PropTypes.arrayOf(PropTypes.shape({ kode: PropTypes.string, label: PropTypes.string })).isRequired,
  nilai: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  galat: PropTypes.string,
};

export default PilihanDaftar;
