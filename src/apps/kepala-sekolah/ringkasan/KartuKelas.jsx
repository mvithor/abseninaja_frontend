// "Kehadiran per kelas": kelas di bawah 90 persen dengan ringkasan, atau semua kelas per tingkat.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import Ikon from '../desain/Ikon.jsx';
import Kartu from '../desain/Kartu.jsx';
import { URL_KEPSEK } from '../aturanKepalaSekolah.js';
import KelasSamping from './KelasSamping.jsx';

const BARIS_TAMPIL = 6;

const persenTeks = (persen) => (persen === null ? '-' : `${persen.toLocaleString('id-ID')}%`);
const ketBaris = (k) => {
  if (k.libur) return 'Libur';
  if (k.persen === null) return 'Belum ada data';
  const bagian = [`${k.hadir} dari ${k.wajib} hadir`];
  if (k.tidakHadir !== null) bagian.push(`${k.tidakHadir} tidak hadir`);
  if (k.belum > 0) bagian.push(`${k.belum} belum tercatat`);
  return bagian.join(', ');
};
const rincian = (k) => (
  k.persen === null ? `${k.kelas}: ${k.libur ? 'libur' : 'belum ada data'}` : `${k.kelas}: ${ketBaris(k)}. Sakit ${k.sakit ?? '-'}, izin ${k.izin ?? '-'}, tanpa keterangan ${k.alpa ?? '-'}`
);

const Ubin = ({ k }) => (
  <Link className={`kx-t${k.zona === 'r' || k.zona === 'w' ? ` ${k.zona}` : ''}`} to={URL_KEPSEK.kehadiran} title={rincian(k)} aria-label={rincian(k)}>
    <span className="kx-tp"><span className="n">{k.kelas}</span><b>{k.libur ? 'Libur' : persenTeks(k.persen)}</b></span>
    <span className="br" aria-hidden="true"><i style={{ width: `${k.persen ?? 0}%` }} /></span>
  </Link>
);
Ubin.propTypes = { k: PropTypes.object.isRequired };

/** Semua kelas, dikelompokkan per tingkat bila server menyebut tingkatnya. */
const SemuaKelas = ({ kelas }) => {
  const kelompok = [...new Map(kelas.semua.map((k) => [k.tingkat ?? '', null])).keys()];
  return (
    <div className="kx-ht">
      {kelompok.map((nama) => {
        const tingkat = kelas.tingkatTampil.find((t) => t.nama === nama);
        return (
          <div className="kx-hg" key={nama || 'lain'}>
            {nama && <h3>{`Kelas ${nama}`}{tingkat && <span>{`Rata-rata ${persenTeks(tingkat.persen)}`}</span>}</h3>}
            <div className="kx-hr">{kelas.semua.filter((k) => (k.tingkat ?? '') === nama).map((k) => <Ubin key={k.kunci} k={k} />)}</div>
          </div>
        );
      })}
    </div>
  );
};
SemuaKelas.propTypes = { kelas: PropTypes.object.isRequired };

const Pantau = ({ kelas, onSemua }) => {
  const daftar = kelas.pantau.slice(0, BARIS_TAMPIL);
  const sisa = kelas.pantau.length - daftar.length;
  return (
    <div className="kx-2c">
      <ol className="kx-rl">
        {daftar.map((k, i) => (
          <li key={k.kunci}>
            <Link className="kx-rw" to={URL_KEPSEK.kehadiran} title={rincian(k)}>
              <span className="rk">{i + 1}</span>
              <span className="nm">{k.kelas}<small>{ketBaris(k)}</small></span>
              <span className="bar"><i className={k.zona} style={{ width: `${k.persen}%` }} /></span>
              <b className={k.zona}>{persenTeks(k.persen)}</b>
            </Link>
          </li>
        ))}
        {sisa > 0 && <li className="mo"><button type="button" onClick={onSemua}>{`Dan ${sisa} kelas lain. Lihat semua kelas`}</button></li>}
        {daftar.length === 0 && kelas.donat.libur === kelas.semua.length && (
          <li><div className="kx-ok"><span className="ico"><Ikon nama="sun" s={22} w={1.8} /></span><b>Semua kelas libur hari ini</b></div></li>
        )}
        {daftar.length === 0 && kelas.donat.tanpa === 0 && kelas.donat.libur < kelas.semua.length && (
          <li><div className="kx-ok"><span className="ico"><Ikon nama="ok" s={22} w={2} /></span><b>Semua kelas 90% ke atas</b><span>Tidak ada kelas yang perlu dipantau hari ini.</span></div></li>
        )}
        {daftar.length === 0 && kelas.donat.tanpa > 0 && (
          <li><div className="kx-ok"><span className="ico"><Ikon nama="clock" s={22} w={1.8} /></span><b>Belum ada kelas di bawah 90%</b><span>{`${kelas.donat.tanpa} kelas belum punya data.`}</span></div></li>
        )}
      </ol>
      <KelasSamping kelas={kelas} />
    </div>
  );
};
Pantau.propTypes = { kelas: PropTypes.object.isRequired, onSemua: PropTypes.func.isRequired };

const KartuKelas = ({ kelas, libur, tanpaData = false, memuat, galat, onUlang }) => {
  const [pilih, setPilih] = useState('pantau');
  // Tanpa satu pun persen: bukan "tidak ada yang perlu dipantau".
  const masuk = kelas?.semua.filter((k) => !k.libur) ?? [];
  const kosong = tanpaData || (masuk.length > 0 && masuk.every((k) => k.persen === null));
  const seg = (nilai, label, jumlah) => (
    <button type="button" aria-pressed={pilih === nilai} onClick={() => setPilih(nilai)}>{label} <b className="kx-n2">{jumlah}</b></button>
  );
  return (
    <Kartu
      judul="Kehadiran per kelas"
      sub="Hari ini. Kelas di bawah 90% perlu dipantau."
      kelas="kx-12"
      memuat={memuat}
      galat={galat}
      adaData={Boolean(kelas)}
      onUlang={onUlang}
      kanan={kelas && !libur && (
        <div className="kx-seg" role="group" aria-label="Tampilan kelas">
          {seg('pantau', 'Perlu dipantau', kosong ? '-' : kelas.pantau.length)}
          {seg('semua', 'Semua kelas', kelas.semua.length)}
        </div>
      )}
    >
      {libur && <div className="kx-ok"><span className="ico"><Ikon nama="sun" s={22} w={1.8} /></span><b>Hari libur</b><span>Tidak ada kehadiran yang dicatat hari ini.</span></div>}
      {!libur && kelas && kelas.semua.length === 0 && <p className="kx-fo">Belum ada data kelas.</p>}
      {!libur && kosong && (
        <div className="kx-ok"><span className="ico"><Ikon nama="clock" s={22} w={1.8} /></span><b>Belum ada data kehadiran hari ini</b><span>Persen per kelas muncul setelah absensi tercatat.</span></div>
      )}
      {!libur && !kosong && kelas && kelas.semua.length > 0 && pilih === 'pantau' && <Pantau kelas={kelas} onSemua={() => setPilih('semua')} />}
      {!libur && kelas && kelas.semua.length > 0 && pilih === 'semua' && <SemuaKelas kelas={kelas} />}
    </Kartu>
  );
};

KartuKelas.propTypes = {
  kelas: PropTypes.shape({ pantau: PropTypes.array, semua: PropTypes.array, donat: PropTypes.object, tingkatTampil: PropTypes.array }),
  libur: PropTypes.bool, tanpaData: PropTypes.bool, memuat: PropTypes.bool, galat: PropTypes.string, onUlang: PropTypes.func,
};

export default KartuKelas;
