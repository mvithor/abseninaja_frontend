// Satu kartu per jurusan (rancangan .jrs-k): kode, nama, status, kepala jurusan, jumlah kelas dan murid, daftar kelas.
import PropTypes from 'prop-types';
import { muridKelas, ringkasDaftar, teksAngka, totalMurid, urutkanKelas } from '../../data-sekolah/aturan.js';
import { BelumAda, Inisial, NamaGelar, TombolIkon } from '../../data-sekolah/bagian.jsx';

const KEPALA = 'M8 7a4 4 0 1 0 8 0a4 4 0 0 0-8 0M6 21v-2a4 4 0 0 1 4-4h.5M19 16v6M16 19h6';

const JurusanKartu = ({ jurusan, kelas = null, bacaSaja = false, onLihat, onEdit, onKepala }) => {
  const isi = kelas ? urutkanKelas(kelas.filter((k) => String(k.Jurusan?.id ?? k.jurusan_id) === String(jurusan.id))) : null;
  const daftar = isi ? ringkasDaftar(isi) : null;
  const nama = jurusan.nama || '-';
  const kepala = jurusan.kepala_jurusan?.nama;
  return (
    <section className="kt ds-satu ds-jurusan" aria-label={nama}>
      <div className="ds-atas">
        {jurusan.kode_lokal && <span className="ds-kode">{jurusan.kode_lokal}</span>}
        <div>
          <h2>{nama}</h2>
          <small>{jurusan.is_aktif ? 'Aktif' : 'Nonaktif'}</small>
        </div>
        {!bacaSaja && (
          <>
            <TombolIkon nama="revisi" label={`Ubah jurusan ${nama}`} onClick={() => onEdit(jurusan.id)} />
            <TombolIkon d={KEPALA} label={`Kelola kepala jurusan ${nama}`} onClick={() => onKepala(jurusan.id)} />
          </>
        )}
      </div>
      <div className="ds-orang">
        <Inisial nama={kepala} />
        <span>
          <b>{kepala ? <NamaGelar nama={kepala} /> : <BelumAda teks="Belum ditetapkan" tenang={!jurusan.is_aktif} />}</b>
          <small>Kepala jurusan</small>
        </span>
      </div>
      <dl className="ds-ringkas">
        <div><dt>Jumlah kelas</dt><dd>{isi ? isi.length : '-'}</dd></div>
        <div><dt>Jumlah murid</dt><dd>{isi ? teksAngka(totalMurid(isi)) : '-'}</dd></div>
      </dl>
      {isi && isi.length === 0 && <p className="ds-ket">Belum ada kelas di jurusan ini.</p>}
      {isi && isi.length > 0 && (
        <>
          <ul className="ds-isi">
            {daftar.tampil.map((k) => <li key={k.id}><b>{k.nama_kelas}</b><span>{teksAngka(muridKelas(k))} murid</span></li>)}
            {daftar.sisa > 0 && <li className="sisa">{daftar.sisa} kelas lagi</li>}
          </ul>
          <button type="button" className="dabt lunak" aria-label={`Lihat kelas jurusan ${nama}`} onClick={() => onLihat(jurusan.id)}>
            {jurusan.kode_lokal ? `Lihat kelas ${jurusan.kode_lokal}` : 'Lihat kelas'}
          </button>
        </>
      )}
    </section>
  );
};

JurusanKartu.propTypes = {
  jurusan: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
    nama: PropTypes.string,
    kode_lokal: PropTypes.string,
    is_aktif: PropTypes.bool,
    kepala_jurusan: PropTypes.shape({ nama: PropTypes.string }),
  }).isRequired,
  /** null = daftar kelas belum diketahui. */
  kelas: PropTypes.array,
  bacaSaja: PropTypes.bool,
  onLihat: PropTypes.func.isRequired,
  onEdit: PropTypes.func.isRequired,
  onKepala: PropTypes.func.isRequired,
};

export default JurusanKartu;
