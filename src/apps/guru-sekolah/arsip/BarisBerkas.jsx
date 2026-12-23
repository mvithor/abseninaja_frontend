// Satu baris berkas rekap (rancangan gaRowB): ikon jenis, judul, "siapa", dan tombol unduh PDF. Baris yang datanya belum
// ada tampil redup dengan alasannya. Rekap tidak masuk ZIP, jadi pada mode pilih banyak kolom kotak centangnya kosong.
import PropTypes from 'prop-types';
import IkonGuru, { TiGuru } from '../desain/IkonGuru';

const IKON_JENIS = Object.freeze({ jurnal: 'book', absensi: 'cal', nilai: 'lst' });

const BarisBerkas = ({ unit, sedang = false, dikunci = false, pilih = false, onUnduh }) => {
  const kosongPilih = pilih && <span className="ga-ck0" />;
  if (!unit.ok) {
    return (
      <li className="ga-lr off">
        {kosongPilih}
        <TiGuru nama={IKON_JENIS[unit.c]} />
        <span className="tx"><b>{unit.judul}</b><small>{unit.siapa}</small></span>
        <span className="ga-no" title={unit.alasan}><IkonGuru nama="no" s={16} w={1.8} />{unit.alasan}</span>
      </li>
    );
  }
  return (
    <li className="ga-lr">
      {kosongPilih}
      <TiGuru nama={IKON_JENIS[unit.c]} />
      <span className="tx"><b>{unit.judul}</b><small>{`${unit.siapa} · PDF`}</small></span>
      <span className="ga-ac">
        {/* Yang berjalan tidak di-`disabled` supaya fokus papan ketik tetap; klik ulang ditolak pembatas unduhan. */}
        <button
          type="button"
          className="ib"
          title="Unduh PDF"
          aria-label={`${sedang ? 'Mengunduh' : 'Unduh'} PDF ${unit.judul}, ${unit.siapa}, semester ${unit.sm === 'genap' ? 'Genap' : 'Ganjil'}`}
          aria-disabled={sedang || undefined}
          disabled={dikunci && !sedang}
          onClick={() => onUnduh(unit)}
        >
          {sedang ? <span className="spin" aria-hidden="true" /> : <IkonGuru nama="dl" s={20} w={1.8} />}
        </button>
      </span>
    </li>
  );
};

BarisBerkas.propTypes = {
  unit: PropTypes.shape({
    c: PropTypes.string.isRequired, ok: PropTypes.bool.isRequired, judul: PropTypes.string.isRequired,
    siapa: PropTypes.string.isRequired, alasan: PropTypes.string, sm: PropTypes.string,
  }).isRequired,
  sedang: PropTypes.bool,
  dikunci: PropTypes.bool,
  pilih: PropTypes.bool,
  onUnduh: PropTypes.func,
};

export default BarisBerkas;
