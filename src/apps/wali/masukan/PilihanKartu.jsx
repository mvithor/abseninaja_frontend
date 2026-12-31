import PropTypes from 'prop-types';
import { IconCheck } from '@tabler/icons-react';

// Pilihan berupa kartu (tinggi >= 48px). Tunggal, atau jamak bila `ganda` (nilai berupa larik).
// Kolom mengikuti rancangan: sampai 3 pilihan sejajar; lebih dari itu 3 kolom (tunggal) atau 2 kolom (jamak).
const PilihanKartu = ({ opsi, nilai, onChange, ariaLabel, ganda = false }) => {
  const terpilih = (kode) => (ganda ? (nilai || []).includes(kode) : nilai === kode);
  const klik = (kode) => {
    if (!ganda) return onChange(kode);
    const sekarang = nilai || [];
    return onChange(sekarang.includes(kode) ? sekarang.filter((x) => x !== kode) : [...sekarang, kode]);
  };
  const banyak = opsi.length > 3;

  return (
    <div role={ganda ? 'group' : 'radiogroup'} aria-label={ariaLabel} className={`daop n${banyak ? (ganda ? 2 : 6) : 3}`}>
      {opsi.map((o) => (
        <button key={o.kode} type="button" role={ganda ? 'checkbox' : 'radio'} aria-checked={terpilih(o.kode)} className="daopt" onClick={() => klik(o.kode)}>
          <i className={ganda ? 'c' : 'r'} aria-hidden="true">{ganda && <IconCheck size={13} stroke={3.2} />}</i>
          <span>
            <b>{o.label}</b>
            {o.deskripsi && <small>{o.deskripsi}</small>}
          </span>
        </button>
      ))}
    </div>
  );
};

PilihanKartu.propTypes = {
  opsi: PropTypes.arrayOf(PropTypes.shape({ kode: PropTypes.string, label: PropTypes.string, deskripsi: PropTypes.string })).isRequired,
  nilai: PropTypes.oneOfType([PropTypes.string, PropTypes.arrayOf(PropTypes.string)]),
  onChange: PropTypes.func.isRequired,
  ariaLabel: PropTypes.string,
  ganda: PropTypes.bool,
};

export default PilihanKartu;
