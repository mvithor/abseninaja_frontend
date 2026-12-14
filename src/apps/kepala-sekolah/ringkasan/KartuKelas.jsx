// "Kehadiran per kelas" dari alpa dan tercatat. Persen hadir, donat ringkasan, dan rata-rata per tingkat menunggu K1.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import Ikon from '../desain/Ikon.jsx';
import Kartu from '../desain/Kartu.jsx';
import { URL_KEPSEK } from '../aturanKepalaSekolah.js';

const BARIS_TAMPIL = 6;

const KartuKelas = ({ kelas, libur, tanpaData = false, memuat, galat, onUlang }) => {
  const [pilih, setPilih] = useState('pantau');
  // Tanpa satu pun angka: bukan "tidak ada yang perlu dipantau".
  const kosong = tanpaData || (kelas ? kelas.semua.length > 0 && kelas.belum === kelas.semua.length : false);
  const daftar = (pilih === 'pantau' ? kelas?.pantau.slice(0, BARIS_TAMPIL) : kelas?.semua) ?? [];
  const sisa = pilih === 'pantau' ? (kelas?.pantau.length ?? 0) - daftar.length : 0;
  const seg = (nilai, label, jumlah) => (
    <button type="button" aria-pressed={pilih === nilai} onClick={() => setPilih(nilai)}>{label} <b className="kx-n2">{jumlah}</b></button>
  );
  return (
    <Kartu
      judul="Kehadiran per kelas"
      sub="Hari ini. Kelas dengan murid tanpa keterangan perlu dipantau."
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
        <div className="kx-ok"><span className="ico"><Ikon nama="clock" s={22} w={1.8} /></span><b>Belum ada data kehadiran hari ini</b><span>Alpa per kelas muncul setelah absensi tercatat.</span></div>
      )}
      {!libur && kelas && kelas.semua.length > 0 && !(kosong && pilih === 'pantau') && (
        <ol className="kx-rl">
          {daftar.map((k, i) => (
            <li key={k.kunci}>
              <Link className="kx-rw" to={URL_KEPSEK.kehadiran}>
                <span className="rk">{i + 1}</span>
                <span className="nm">{k.kelas}<small>{k.tercatat === null || k.alpa === null ? 'Belum ada absensi' : `${k.alpa} alpa dari ${k.tercatat} tercatat`}</small></span>
                <span className="bar"><i className={k.alpa > 0 ? 'r' : ''} style={{ width: `${k.bagian}%` }} /></span>
                <b className={k.alpa > 0 ? 'r' : ''}>{k.alpa === null ? '-' : `${k.alpa} alpa`}</b>
              </Link>
            </li>
          ))}
          {sisa > 0 && <li className="mo"><button type="button" onClick={() => setPilih('semua')}>{`Dan ${sisa} kelas lain. Lihat semua kelas`}</button></li>}
          {daftar.length === 0 && kelas.belum > 0 && (
            <li><div className="kx-ok"><span className="ico"><Ikon nama="clock" s={22} w={1.8} /></span><b>Belum ada alpa tercatat</b><span>{`${kelas.belum} kelas belum punya data.`}</span></div></li>
          )}
          {daftar.length === 0 && kelas.belum === 0 && (
            <li><div className="kx-ok"><span className="ico"><Ikon nama="ok" s={22} w={2} /></span><b>Tidak ada kelas yang perlu dipantau</b><span>Tidak ada murid tanpa keterangan hari ini.</span></div></li>
          )}
        </ol>
      )}
    </Kartu>
  );
};

KartuKelas.propTypes = {
  kelas: PropTypes.shape({ pantau: PropTypes.array, semua: PropTypes.array, belum: PropTypes.number }), libur: PropTypes.bool,
  tanpaData: PropTypes.bool, memuat: PropTypes.bool,
  galat: PropTypes.string, onUlang: PropTypes.func,
};

export default KartuKelas;
