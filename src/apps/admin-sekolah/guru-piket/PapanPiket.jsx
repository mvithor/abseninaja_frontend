// Papan minggu guru piket (rancangan .gp-*): satu kolom per hari sekolah, lalu tabel "Tanggal khusus".
import { useState } from 'react';
import PropTypes from 'prop-types';
import Ikon from '../../../components/ui/Ikon.jsx';
import { KeadaanKosong } from '../../../components/ui/Keadaan.jsx';
import { Inisial, NamaGelar } from '../data-sekolah/bagian.jsx';
import { formatTanggal } from '../../agenda-akademik/aturanAgenda.js';
import { HARI, papanMinggu, teksJadwalPiket, urutkanPiket } from './aturan.js';

const labelCabut = (p) => `Cabut jadwal piket ${p.nama || ''}, ${teksJadwalPiket(p)}`;

const TombolCabut = ({ piket, kelas, onCabut }) => (
  <button type="button" className={`wib ${kelas}`} aria-haspopup="dialog" aria-label={labelCabut(piket)} onClick={() => onCabut(piket)}>
    <Ikon nama={kelas === 'gp-cab' ? 'x' : 'hapus'} s={16} w={2} />
  </button>
);
TombolCabut.propTypes = { piket: PropTypes.object.isRequired, kelas: PropTypes.string.isRequired, onCabut: PropTypes.func.isRequired };

const Orang = ({ piket, berhalangan, onCabut }) => (
  <li className="gp-org">
    <Inisial nama={piket.nama || '-'} />
    <span className="gp-tx">
      <b><NamaGelar nama={piket.nama || '-'} /></b>
      {piket.pegawai_nonaktif === true && <span className="wtg">Nonaktif</span>}
      {piket.catatan && <small>{piket.catatan}</small>}
      {piket.tanggal && <span className="gp-tag">Hanya {formatTanggal(piket.tanggal)}</span>}
      {berhalangan && <span className="gp-izin">Berhalangan</span>}
    </span>
    <TombolCabut piket={piket} kelas="gp-cab" onCabut={onCabut} />
  </li>
);
Orang.propTypes = { piket: PropTypes.object.isRequired, berhalangan: PropTypes.bool.isRequired, onCabut: PropTypes.func.isRequired };

const Kolom = ({ kolom, hariIni, onTambah, onCabut }) => {
  const kini = kolom.tanggal === hariIni;
  const nama = HARI[kolom.hari];
  return (
    <section className={`kt gp-kol${kini ? ' kini' : ''}`} aria-label={nama}>
      <div className="gp-kh">
        <h2>{nama}</h2>
        {kini ? <span className="gp-ini">Hari ini</span> : <span>{kolom.baris.length ? `${kolom.baris.length} guru` : ''}</span>}
      </div>
      {kolom.baris.length ? (
        <ul className="gp-list">
          {kolom.baris.map((p) => (
            <Orang key={p.id} piket={p} berhalangan={kini && Boolean(p.berhalangan_hari_ini)} onCabut={onCabut} />
          ))}
        </ul>
      ) : (
        <div className="gp-nihil"><Ikon nama="ssawas" s={18} /><span>Belum ada guru piket</span></div>
      )}
      <button type="button" className="gp-tmb" aria-haspopup="dialog" aria-label={`Tambah guru piket hari ${nama}`} onClick={() => onTambah({ hari: String(kolom.hari) })}>
        <Ikon nama="jsplus" s={16} w={2} />Tambah
      </button>
    </section>
  );
};
Kolom.propTypes = {
  kolom: PropTypes.shape({ hari: PropTypes.number, tanggal: PropTypes.string, baris: PropTypes.array }).isRequired,
  hariIni: PropTypes.string.isRequired, onTambah: PropTypes.func.isRequired, onCabut: PropTypes.func.isRequired,
};

const PapanPiket = ({ daftar, sekolah, hariIni, onTambah, onCabut }) => {
  const [denganLewat, setDenganLewat] = useState(false);
  const papan = papanMinggu(daftar, sekolah, hariIni);
  const bertanggal = urutkanPiket(daftar.filter((p) => p.tanggal));
  const lewat = bertanggal.filter((p) => p.tanggal < hariIni).length;
  const khusus = denganLewat ? bertanggal : bertanggal.filter((p) => p.tanggal >= hariIni);
  return (
    <>
      <div className="gp-papan" style={{ '--n': papan.length }}>
        {papan.map((k) => <Kolom key={k.hari} kolom={k} hariIni={hariIni} onTambah={onTambah} onCabut={onCabut} />)}
      </div>
      <section className="kt gp-daftar">
        <div className="gp-jd"><h2>Tanggal khusus</h2><p>Piket tambahan pada satu tanggal, di luar jadwal mingguan.</p></div>
        {khusus.length ? (
          <table className="ds-tb gp-tb">
            <thead><tr><th scope="col">Tanggal</th><th scope="col">Guru</th><th scope="col">Catatan</th><th scope="col">Aksi</th></tr></thead>
            <tbody>
              {khusus.map((p) => (
                <tr key={p.id}>
                  <td data-l="Tanggal">{formatTanggal(p.tanggal)}{p.tanggal < hariIni && <small>Sudah lewat</small>}</td>
                  <td data-l="Guru"><span className="ds-orang"><Inisial nama={p.nama || '-'} /><span><b><NamaGelar nama={p.nama || '-'} /></b>{p.pegawai_nonaktif === true && <span className="wtg">Nonaktif</span>}</span></span></td>
                  <td data-l="Catatan">{p.catatan || '-'}</td>
                  <td data-l="Aksi"><TombolCabut piket={p} kelas="gp-hps" onCabut={onCabut} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <KeadaanKosong
            ikon="cal"
            judul="Belum ada tanggal khusus"
            teks="Tambahkan bila ada hari yang butuh guru piket di luar jadwal mingguan."
          />
        )}
        {lewat > 0 && (
          <button type="button" className="gp-lewat" aria-pressed={denganLewat} onClick={() => setDenganLewat((v) => !v)}>
            {denganLewat ? 'Sembunyikan yang sudah lewat' : `Tampilkan yang sudah lewat (${lewat})`}
          </button>
        )}
      </section>
    </>
  );
};
PapanPiket.propTypes = {
  daftar: PropTypes.array.isRequired, sekolah: PropTypes.arrayOf(PropTypes.number), hariIni: PropTypes.string.isRequired,
  onTambah: PropTypes.func.isRequired, onCabut: PropTypes.func.isRequired,
};

export default PapanPiket;
