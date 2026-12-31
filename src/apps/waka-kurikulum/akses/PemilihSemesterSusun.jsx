// Pilihan "Semester yang disusun" di kepala halaman (rancangan: 288 px, ponsel penuh). Nilai '' = semester aktif.
import PropTypes from 'prop-types';
import Dropdown from '../../admin-sekolah/dasbor/umum/Dropdown.jsx';

const AKTIF = 'aktif';

const PemilihSemesterSusun = ({ value, onChange, disabled, opsi, labelAktif }) => {
  const teksAktif = labelAktif ? `${labelAktif} (Aktif)` : 'Semester aktif';
  const pilihan = [
    { nilai: AKTIF, teks: teksAktif, dipilih: value === '' },
    ...opsi.map((s) => ({ nilai: s.id, teks: `${s.label} (belum aktif)`, dipilih: s.id === value })),
  ];
  return (
    <>
      <Dropdown
        id="semester-susun"
        label="Semester yang disusun"
        teks={pilihan.find((o) => o.dipilih)?.teks ?? teksAktif}
        opsi={pilihan}
        onPilih={(nilai) => onChange({ target: { value: nilai === AKTIF ? '' : nilai } })}
        abaikanPilihUlang
        nonaktif={disabled}
        tinggiOpsi={44}
      />
      {disabled && <p className="js-ket" role="status">Pilihan semester terkunci selama penyimpanan berlangsung.</p>}
    </>
  );
};

PemilihSemesterSusun.propTypes = {
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  disabled: PropTypes.bool,
  opsi: PropTypes.arrayOf(PropTypes.shape({ id: PropTypes.string.isRequired, label: PropTypes.string })).isRequired,
  labelAktif: PropTypes.string,
};

export default PemilihSemesterSusun;
