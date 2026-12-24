// Satu kartu per hari (rancangan .hr-k): kategori, keterangan, jam belajar, jumlah jam pelajaran, tipe, dan status.
import PropTypes from 'prop-types';
import { TombolIkon } from '../../data-sekolah/bagian.jsx';

const HariKartu = ({ hari, bacaSaja = false, onEdit, onHapus }) => {
  const { nama, baris } = hari;
  let gayaKategori;
  if (!baris) gayaKategori = 'hr-belum';
  else if (!hari.aktif) gayaKategori = 'hr-mati';
  const isi = [
    ['Jam belajar', hari.rentang],
    ['Jam pelajaran', hari.jumlahJam],
    ['Tipe', hari.tipe],
    ['Status', hari.status],
  ];
  return (
    <section className="kt hr-k" aria-label={nama}>
      <div className="hr-atas">
        <h2>{nama}</h2>
        {hari.kini && <span className="hr-ini">Hari ini</span>}
        {!bacaSaja && baris && (
          <span className="hr-aksi">
            <TombolIkon nama="revisi" label={`Ubah ${nama}`} onClick={() => onEdit(baris.id)} />
            <TombolIkon nama="hapus" bahaya label={`Hapus ${nama}`} onClick={() => onHapus(baris.id)} />
          </span>
        )}
      </div>
      <p className="hr-pk"><b className={gayaKategori}>{hari.kategori}</b><small>{hari.keterangan}{hari.catatan && <><br />{`Keterangan tersimpan: ${hari.catatan}`}</>}</small></p>
      <dl className="hr-dl">
        {isi.map(([judul, nilai]) => <div key={judul}><dt>{judul}</dt><dd>{nilai}</dd></div>)}
      </dl>
    </section>
  );
};

HariKartu.propTypes = {
  /** Satu entri dari `susunHari`; `baris` null = hari belum diisi. */
  hari: PropTypes.shape({
    nama: PropTypes.string, baris: PropTypes.object, aktif: PropTypes.bool, kini: PropTypes.bool,
    kategori: PropTypes.string, keterangan: PropTypes.string, catatan: PropTypes.string, rentang: PropTypes.string,
    jumlahJam: PropTypes.oneOfType([PropTypes.number, PropTypes.string]), tipe: PropTypes.string, status: PropTypes.string,
  }).isRequired,
  bacaSaja: PropTypes.bool,
  onEdit: PropTypes.func.isRequired,
  onHapus: PropTypes.func.isRequired,
};

export default HariKartu;
