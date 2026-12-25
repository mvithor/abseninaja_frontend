// Kisi kartu tugas (rancangan .tg-kg): satu kartu per tugas, paling banyak tiga baris kelas.
import PropTypes from 'prop-types';
import { KATEGORI_TUGAS, labelDari, STATUS_TUGAS } from './aturanTugas.js';
import { hariTanggal, sisaHari, teksSisa } from './kelompokTugas.js';

const BarisKelas = ({ t, draf }) => {
  // `target_count` 0 pada tugas satu kelas penuh: jumlah murid sekelas tidak diketahui, jadi tidak ditulis.
  const n = t.target_count > 0 ? t.target_count : 0;
  const sudah = t.metrics?.submissions_submitted ?? 0;
  return (
    <li>
      <b>{t.jadwal?.kelas ?? ''}</b>
      {n > 0 && !draf ? <span className="tg-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, Math.round((sudah / n) * 100))}%` }} /></span> : <span />}
      <span>{draf ? '-' : n > 0 ? `${sudah} dari ${n}` : `${sudah} mengumpulkan`}</span>
    </li>
  );
};
BarisKelas.propTypes = { t: PropTypes.object.isRequired, draf: PropTypes.bool.isRequired };

const Kartu = ({ g, hariIni, zona, terkunci, onRincian, onNilai, onLanjut }) => {
  const draf = g.status === 'DRAFT';
  const terbit = g.status === 'PUBLISHED';
  const sisa = sisaHari(g.due_at, hariIni, zona);
  const lebih = g.baris.length > 3;
  const tampil = lebih ? g.baris.slice(0, 2) : g.baris;
  const bisaNilai = terbit && g.perlu > 0 && !terkunci;
  let kaki;
  if (draf) kaki = 'Belum terlihat murid';
  else if (terbit && g.perlu > 0) kaki = <><b>{g.perlu}</b> perlu dinilai</>;
  else kaki = `${g.dinilai} sudah dinilai`;

  return (
    <article className="kt tg-c">
      <div className="tg-c-h">
        <span>{[g.mapel, labelDari(KATEGORI_TUGAS, g.kategori), g.sasaranMurid ? 'Murid tertentu' : ''].filter(Boolean).join(' · ')}</span>
        {terbit
          ? <span className={sisa !== null && sisa >= 0 && sisa <= 3 ? 'dekat' : undefined}>{teksSisa(sisa)}</span>
          : <span className="tg-tag">{STATUS_TUGAS[g.status]?.teks ?? g.status}</span>}
      </div>
      <h3>{g.judul}</h3>
      <p className="tg-c-b">{g.due_at ? `Batas ${hariTanggal(g.due_at, zona)}` : 'Tanpa batas'}</p>
      <ul>
        {tampil.map((t) => <BarisKelas key={t.id} t={t} draf={draf} />)}
        {lebih && <li className="lagi">{`dan ${g.baris.length - 2} kelas lain`}</li>}
      </ul>
      <div className="tg-c-f">
        <span>{kaki}</span>
        {bisaNilai ? (
          <>
            <button type="button" className="bt tolak" aria-label={`Rincian ${g.judul}`} onClick={() => onRincian(g)}>Rincian</button>
            <button type="button" className="btn-p" aria-label={`Beri nilai ${g.judul}`} onClick={() => onNilai(g)}>Beri nilai</button>
          </>
        ) : (
          <button
            type="button" className="btn-s" aria-label={`${draf ? 'Lanjutkan' : 'Rincian'} ${g.judul}`}
            onClick={() => (draf ? onLanjut(g) : onRincian(g))}
          >
            {draf ? 'Lanjutkan' : 'Rincian'}
          </button>
        )}
      </div>
    </article>
  );
};
Kartu.propTypes = {
  g: PropTypes.object.isRequired, hariIni: PropTypes.string.isRequired, zona: PropTypes.string, terkunci: PropTypes.bool.isRequired,
  onRincian: PropTypes.func.isRequired, onNilai: PropTypes.func.isRequired, onLanjut: PropTypes.func.isRequired,
};

const DaftarTugas = ({ grup, ...lain }) => (
  <div className="tg-kg">
    {grup.map((g) => <Kartu key={g.id} g={g} {...lain} />)}
  </div>
);
DaftarTugas.propTypes = { grup: PropTypes.array.isRequired };

export default DaftarTugas;
