// Satu kartu per tingkat (rancangan .tkt-k): jumlah kelas dan murid, daftar kelas, dan keadaan wali kelas.
import PropTypes from 'prop-types';
import {
  judulTingkat, kelasSetingkat, muridKelas, teksAngka, totalMurid, urutkanKelas, waliDari,
} from '../../data-sekolah/aturan.js';
import { BelumAda, TombolIkon } from '../../data-sekolah/bagian.jsx';

const TingkatKartu = ({
  tingkat, kelas = null, peta = null, bacaSaja = false, onLihat, onEdit, onHapus,
}) => {
  const isi = kelas ? urutkanKelas(kelasSetingkat(kelas, tingkat)) : null;
  const tanpaWali = isi && peta ? isi.filter((k) => waliDari(peta, k).length === 0).length : null;
  const nama = tingkat.nama_tingkat;
  return (
    <section className="kt ds-satu" aria-label={judulTingkat(nama)}>
      <div className="ds-atas">
        <div><h2>{judulTingkat(nama)}</h2></div>
        {!bacaSaja && (
          <>
            <TombolIkon nama="revisi" label={`Ubah ${judulTingkat(nama)}`} onClick={() => onEdit(tingkat.id)} />
            <TombolIkon nama="hapus" bahaya label={`Hapus ${judulTingkat(nama)}`} onClick={() => onHapus(tingkat.id)} />
          </>
        )}
      </div>
      <dl className="ds-ringkas">
        <div><dt>Jumlah kelas</dt><dd>{isi ? isi.length : '-'}</dd></div>
        <div><dt>Jumlah murid</dt><dd>{isi ? teksAngka(totalMurid(isi)) : '-'}</dd></div>
      </dl>
      {isi && isi.length > 0 && (
        <ul className="ds-isi">
          {isi.map((k) => <li key={k.id}><b>{k.nama_kelas}</b><span>{teksAngka(muridKelas(k))} murid</span></li>)}
        </ul>
      )}
      {isi && isi.length === 0 && <p className="ds-ket">Belum ada kelas di tingkat ini.</p>}
      {tanpaWali !== null && isi.length > 0 && (
        <p className="ds-ket">
          {tanpaWali ? <BelumAda teks={`${tanpaWali} kelas belum ada wali kelas`} /> : 'Semua kelas sudah punya wali kelas'}
        </p>
      )}
      {isi && isi.length > 0 && (
        <button type="button" className="dabt lunak" onClick={() => onLihat(nama)}>{`Lihat kelas ${nama}`}</button>
      )}
    </section>
  );
};

TingkatKartu.propTypes = {
  tingkat: PropTypes.shape({ id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]), nama_tingkat: PropTypes.string }).isRequired,
  /** null = daftar kelas belum diketahui. */
  kelas: PropTypes.array,
  peta: PropTypes.instanceOf(Map),
  bacaSaja: PropTypes.bool,
  onLihat: PropTypes.func.isRequired,
  onEdit: PropTypes.func.isRequired,
  onHapus: PropTypes.func.isRequired,
};

export default TingkatKartu;
