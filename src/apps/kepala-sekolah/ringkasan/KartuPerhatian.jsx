// "Perlu perhatian". Daftar murid absen beruntun baru diminta saat butirnya dibuka. Aturan "2 kali dalam 5 hari" menunggu
// K1, jadi butirnya memakai daftar absen beruntun yang sudah ada.
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { inisialNama } from '../../admin-sekolah/sesi/aturan.js';
import Ikon from '../desain/Ikon.jsx';
import Kartu from '../desain/Kartu.jsx';
import { URL_KEPSEK } from '../aturanKepalaSekolah.js';

const URL_BERUNTUN = `${URL_KEPSEK.perhatian}?jenis=beruntun`;

const Isi = ({ judul, teks }) => <span className="kx-pt"><b>{judul}</b><small>{teks}</small></span>;
Isi.propTypes = { judul: PropTypes.string.isRequired, teks: PropTypes.string.isRequired };

const Daftar = ({ murid }) => {
  if (murid.memuat) return <p style={{ margin: 12 }}>Memuat daftar murid...</p>;
  if (murid.galat) {
    return (
      <p style={{ margin: 12 }} role="alert">
        {murid.galat} <button type="button" className="kx-lk" onClick={murid.onUlang}>Coba lagi</button>
      </p>
    );
  }
  return (
    <>
      {murid.baris.length === 0 && <p style={{ margin: 12 }}>Tidak ada murid yang absen beruntun.</p>}
      {murid.baris.slice(0, 3).map((b) => (
        <Link key={b.siswaId ?? b.nama} to={URL_BERUNTUN}>
          <span className="av2">{inisialNama(b.nama)}</span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span className="nm">{b.nama}</span>
            <small>{[b.kelas, b.keteranganJumlah].filter(Boolean).join(' · ')}</small>
          </span>
          <Ikon nama="arr" />
        </Link>
      ))}
      <Link className="mo" to={URL_BERUNTUN}>Buka daftar lengkap</Link>
    </>
  );
};
Daftar.propTypes = { murid: PropTypes.object.isRequired };

const KartuPerhatian = ({ terbuka, onBuka, murid, kelas, izin, memuat, jabatan, galatKelas = '', onUlangKelas }) => (
  <Kartu judul="Perlu perhatian" sub="Hal yang butuh koordinasi, diurutkan menurut mendesaknya" kelas="kx-5" memuat={memuat}>
    <ul className="kx-pi">
      <li>
        <button type="button" className="kx-pb" aria-expanded={terbuka} aria-controls="kp-beruntun" onClick={onBuka}>
          <span className="kx-ico t"><Ikon nama="users" s={18} w={1.8} /></span>
          <Isi judul="Murid absen beruntun" teks="Perlu dihubungi wali dan wali kelas." />
          <span className="kx-pr"><span className="kx-tg t">Tinggi</span><Ikon nama="chev" s={18} /></span>
        </button>
        <div className="kx-px" id="kp-beruntun" hidden={!terbuka}>{terbuka && <Daftar murid={murid} />}</div>
      </li>
      {galatKelas && (
        <li>
          <p style={{ margin: 12 }} role="alert">
            {`Alpa per kelas hari ini: ${galatKelas}`} <button type="button" className="kx-lk" onClick={onUlangKelas}>Coba lagi</button>
          </p>
        </li>
      )}
      {kelas && (
        <li>
          <Link className="kx-pb" to={URL_KEPSEK.kehadiran}>
            <span className="kx-ico s"><Ikon nama="grid" s={18} w={1.8} /></span>
            <Isi judul={`${kelas.kelas} paling banyak alpa: ${kelas.alpa} murid`} teks={`${kelas.alpa} dari ${kelas.tercatat ?? '-'} murid tercatat alpa hari ini.`} />
            <span className="kx-pr"><span className="kx-tg s">Sedang</span><Ikon nama="arr" /></span>
          </Link>
        </li>
      )}
      {izin && izin.murid !== null && izin.pegawai !== null && izin.murid + izin.pegawai > 0 && (
        <li>
          <div className="kx-pb" style={{ cursor: 'default' }}>
            <span className="kx-ico n"><Ikon nama="info" s={18} w={1.8} /></span>
            <Isi judul={`${izin.murid + izin.pegawai} izin menunggu keputusan`} teks={`${izin.murid} murid dan ${izin.pegawai} pegawai. Keputusan ada di admin sekolah.`} />
            <span className="kx-pr"><span className="kx-tg n">Info</span></span>
          </div>
        </li>
      )}
    </ul>
    <div className="kx-nt">
      <Ikon nama="info" />
      <span>{`${jabatan} memantau. Keputusan izin dan perubahan absensi dilakukan admin sekolah.`}</span>
    </div>
  </Kartu>
);

KartuPerhatian.propTypes = {
  terbuka: PropTypes.bool.isRequired, onBuka: PropTypes.func.isRequired, murid: PropTypes.object.isRequired, kelas: PropTypes.object,
  izin: PropTypes.object, memuat: PropTypes.bool, jabatan: PropTypes.string.isRequired, galatKelas: PropTypes.string, onUlangKelas: PropTypes.func,
};

export default KartuPerhatian;
