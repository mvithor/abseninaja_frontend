// "Sesi mengajar hari ini" (.sk-card), hanya dilihat. Data dan rincian memakai rute Sesi kepala sekolah.
import PropTypes from 'prop-types';
import { labelSesi } from '../../admin-sekolah/sesi/status.js';
import PenandaStatus from '../../admin-sekolah/sesi/PenandaStatus.jsx';
import Ikon from '../desain/Ikon.jsx';
import Kartu from '../desain/Kartu.jsx';
import { BATAS_BELUM } from './aturanRingkasan.js';

const Kotak = ({ label, ikon, nada, nilai, ket }) => (
  <div className="kx-bx1">
    <span className="l"><span className={`ti ${nada}`}><Ikon nama={ikon} w={1.9} /></span>{label}</span>
    <b>{nilai}</b>
    <small>{ket}</small>
  </div>
);
Kotak.propTypes = {
  label: PropTypes.string.isRequired, ikon: PropTypes.string.isRequired, nada: PropTypes.string.isRequired,
  nilai: PropTypes.number.isRequired, ket: PropTypes.string.isRequired,
};

const Pesan = ({ ikon, judul, teks }) => (
  <div className="kx-ok"><span className="ico"><Ikon nama={ikon} s={22} w={1.8} /></span><b>{judul}</b><span>{teks}</span></div>
);
Pesan.propTypes = { ikon: PropTypes.string.isRequired, judul: PropTypes.string.isRequired, teks: PropTypes.string.isRequired };

const KOSONG = {
  libur: ['sun', 'Hari libur, tidak ada sesi', 'Sesi tidak dibuat pada hari libur dan tidak ada yang perlu diisi guru.'],
  belum_ada_jadwal: ['cal', 'Belum ada jadwal pelajaran', 'Sesi harian dibuat otomatis dari jadwal pelajaran. Jadwal disusun oleh admin sekolah.'],
  tanpa_sesi: ['cal', 'Tidak ada sesi hari ini', 'Jadwal pelajaran ada, tetapi tidak ada sesi yang dibuat untuk hari ini.'],
};

const Berisi = ({ ringkas, onBuka, onSemua }) => {
  const { hitung, belum, tanpaGuru, total, kosong } = ringkas;
  const tampil = belum.slice(0, BATAS_BELUM);
  return (
    <>
      <div className="kx-bxs" role="group" aria-label="Hitungan sesi hari ini">
        <Kotak label="Berlangsung" ikon="play" nada="m" nilai={hitung.berlangsung} ket="sesi sedang berjalan" />
        <Kotak label="Belum diisi" ikon="clock" nada="w" nilai={hitung.belum_diisi} ket="lewat tanpa absensi" />
        <Kotak label="Sudah diisi" ikon="okc" nada="s" nilai={hitung.sudah_diisi} ket={`dari ${total} sesi`} />
      </div>
      <p className="sk-mu">{`${hitung.belum_mulai} sesi belum mulai.`}</p>
      {tanpaGuru.jumlah > 0 && (
        <div className="sk-tg" role="note">
          <span className="ic"><Ikon nama="off" s={20} w={1.8} /></span>
          <div className="tx"><b>{`${tanpaGuru.jumlah} sesi tanpa guru`}</b><span>{tanpaGuru.teks}</span></div>
          <button type="button" className="kx-lk" onClick={() => onSemua('menunggu_pengganti')}>Lihat sesi <Ikon nama="arr" /></button>
        </div>
      )}
      <div className="sk-lh"><h3>Sesi belum diisi</h3><span>{`${belum.length} sesi`}</span></div>
      {tampil.length === 0 ? (
        <div className="sk-em">
          <Ikon nama={kosong.ikon} s={18} w={1.8} />
          <span>{kosong.teks}</span>
        </div>
      ) : (
        <ul className="sk-l">
          {tampil.map((s) => (
            <li key={s.sesiId}>
              <button
                type="button"
                className={`sk-r${s.penggantian ? ' sk-r-pengganti' : ''}`}
                aria-haspopup="dialog"
                aria-label={`Rincian sesi ${s.mapel.nama}, ${s.kelas.nama}, ${labelSesi(s.status, s.guru?.alasan, s.penggantian)}${s.penggantian?.lengkap === false ? ', Sebagian jam belum berpengganti' : ''}`}
                onClick={() => onBuka(s.sesiId)}
              >
                <span className="kl">{s.kelas.nama}</span>
                <span className="mg"><span className="mp">{s.mapel.nama}</span><span className="gu">{s.guru?.nama ?? '-'}</span></span>
                <span className="jm">{`${s.jamMulai} sampai ${s.jamSelesai}`}</span>
                <span className="st"><PenandaStatus status={s.status} penggantian={s.penggantian} />{s.penggantian?.lengkap === false && <small>Sebagian jam belum berpengganti</small>}</span>
                <Ikon nama="right" w={1.8} className="ch" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {belum.length > BATAS_BELUM && <p className="sk-more">{`${belum.length - BATAS_BELUM} sesi lain ada di daftar lengkap.`}</p>}
    </>
  );
};
Berisi.propTypes = { ringkas: PropTypes.object.isRequired, onBuka: PropTypes.func.isRequired, onSemua: PropTypes.func.isRequired };

const KartuSesi = ({ keadaan, ringkas, memuat, galat, adaData = false, onUlang, diperbarui, onBuka, onSemua }) => (
  <Kartu
    judul="Sesi mengajar hari ini"
    sub="Apakah pembelajaran berjalan, dan adakah kelas tanpa guru"
    kelas="sk-card"
    memuat={memuat}
    galat={galat}
    adaData={adaData}
    onUlang={onUlang}
    tinggiMuat={292}
    kaki={(!galat || adaData) && (
      <div className="kx-ft">
        <span>{diperbarui}</span>
        {ringkas && <button type="button" className="kx-lk" onClick={onSemua}>{`Lihat semua sesi (${ringkas.total})`} <Ikon nama="arr" /></button>}
      </div>
    )}
  >
    {ringkas && <Berisi ringkas={ringkas} onBuka={onBuka} onSemua={onSemua} />}
    {!ringkas && KOSONG[keadaan] && <Pesan ikon={KOSONG[keadaan][0]} judul={KOSONG[keadaan][1]} teks={KOSONG[keadaan][2]} />}
  </Kartu>
);

KartuSesi.propTypes = {
  keadaan: PropTypes.string, ringkas: PropTypes.object, memuat: PropTypes.bool, galat: PropTypes.string, adaData: PropTypes.bool,
  onUlang: PropTypes.func,
  diperbarui: PropTypes.string, onBuka: PropTypes.func.isRequired, onSemua: PropTypes.func.isRequired,
};

export default KartuSesi;
