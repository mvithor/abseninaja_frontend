// Satu kartu per kategori waktu (rancangan .hr-k di .ktw-kartu): total waktu sepekan, hari, jam, dan isi mata pelajaran.
import PropTypes from 'prop-types';
import { TombolIkon } from '../../data-sekolah/bagian.jsx';
import { teksLama } from '../../kalender-waktu/aturan.js';

const KategoriWaktuKartu = ({ entri, bacaSaja = false, onEdit, onHapus }) => {
  const { nama, kali, kategori } = entri;
  let utama = '-';
  let keterangan = 'Jam pelajaran belum dapat dimuat';
  if (kali !== null) {
    utama = kali ? teksLama(entri.menit) : 'Belum dipakai';
    keterangan = kali ? `Dipakai ${kali} kali dalam sepekan` : 'Belum ada di jam pelajaran';
  }
  const isi = [
    ['Hari', entri.hari],
    ['Jam', entri.jam],
    ['Mata pelajaran', entri.bisaMapel ? 'Bisa diisi' : 'Tidak diisi'],
  ];
  return (
    <section className="kt hr-k" aria-label={nama}>
      <div className="hr-atas">
        <h2>{nama}</h2>
        {!bacaSaja && (
          <span className="hr-aksi">
            <TombolIkon nama="revisi" label={`Ubah ${nama}`} onClick={() => onEdit(kategori.id)} />
            <TombolIkon nama="hapus" bahaya label={`Hapus ${nama}`} onClick={() => onHapus(kategori.id)} />
          </span>
        )}
      </div>
      <p className="hr-pk"><b className={kali === 0 ? 'hr-mati' : undefined}>{utama}</b><small>{keterangan}</small></p>
      <dl className="hr-dl">
        {isi.map(([judul, nilai]) => <div key={judul}><dt>{judul}</dt><dd>{nilai}</dd></div>)}
      </dl>
    </section>
  );
};

KategoriWaktuKartu.propTypes = {
  /** Satu entri dari `susunKategori`; `kali` null = jam pelajaran belum diketahui. */
  entri: PropTypes.shape({
    nama: PropTypes.string, kategori: PropTypes.object, kali: PropTypes.number, menit: PropTypes.number,
    hari: PropTypes.string, jam: PropTypes.string, bisaMapel: PropTypes.bool,
  }).isRequired,
  bacaSaja: PropTypes.bool,
  onEdit: PropTypes.func.isRequired,
  onHapus: PropTypes.func.isRequired,
};

export default KategoriWaktuKartu;
