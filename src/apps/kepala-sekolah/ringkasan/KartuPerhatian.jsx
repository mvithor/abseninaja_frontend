// "Perlu perhatian". Jumlahnya datang dari ringkasan hitungan (tanpa nama); daftar nama baru diminta saat butirnya dibuka.
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { Alert } from '@mui/material';
import { KETERANGAN_HARI_INI_MENUNGGU } from '../../agenda-akademik/aturanLaporanKalender.js';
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
      {murid.baris.length === 0 && <p style={{ margin: 12 }}>Tidak ada murid yang sering tanpa keterangan.</p>}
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
      <Link className="mo" to={URL_BERUNTUN}>{Number.isFinite(murid.jumlah) ? `Buka semua ${murid.jumlah} murid` : 'Buka daftar lengkap'}</Link>
    </>
  );
};
Daftar.propTypes = { murid: PropTypes.object.isRequired };

const persenTeks = (persen) => `${persen.toLocaleString('id-ID')}%`;

const KartuPerhatian = ({ terbuka, onBuka, murid, kelas, rataSekolah, izin, memuat, jabatan, galatKelas = '', onUlangKelas, jendela = 5, menunggu = false }) => (
  <Kartu judul="Perlu perhatian" sub="Hal yang butuh koordinasi, diurutkan menurut mendesaknya" kelas="kx-5" memuat={memuat}>
    {menunggu && <Alert severity="info" sx={{ mb: 1.5 }}>{KETERANGAN_HARI_INI_MENUNGGU}</Alert>}
    <ul className="kx-pi">
      {murid.jumlah === 0 ? (
        <li>
          <div className="kx-ok">
            <span className="ico"><Ikon nama="ok" s={22} w={2} /></span>
            <b>Tidak ada murid yang perlu ditindaklanjuti</b>
            <span>{`Tidak ada yang tanpa keterangan 2 kali atau lebih dalam ${jendela} hari sekolah.`}</span>
          </div>
        </li>
      ) : (
        <li>
          <button type="button" className="kx-pb" aria-expanded={terbuka} aria-controls="kp-beruntun" onClick={onBuka}>
            <span className="kx-ico t"><Ikon nama="users" s={18} w={1.8} /></span>
            <Isi
              judul={Number.isFinite(murid.jumlah) ? `${murid.jumlah} murid tanpa keterangan 2 kali atau lebih` : 'Murid sering tanpa keterangan'}
              teks={`Dalam ${jendela} hari sekolah terakhir. Perlu dihubungi wali dan wali kelas.`}
            />
            <span className="kx-pr"><span className="kx-tg t">Tinggi</span><Ikon nama="chev" s={18} /></span>
          </button>
          <div className="kx-px" id="kp-beruntun" hidden={!terbuka}>{terbuka && <Daftar murid={murid} />}</div>
        </li>
      )}
      {galatKelas && (
        <li>
          <p style={{ margin: 12 }} role="alert">
            {`Kehadiran per kelas hari ini: ${galatKelas}`} <button type="button" className="kx-lk" onClick={onUlangKelas}>Coba lagi</button>
          </p>
        </li>
      )}
      {kelas && (
        <li>
          <Link className="kx-pb" to={URL_KEPSEK.kehadiran}>
            <span className="kx-ico s"><Ikon nama="grid" s={18} w={1.8} /></span>
            <Isi
              judul={`${kelas.kelas} paling rendah: ${persenTeks(kelas.persen)}`}
              teks={`${kelas.hadir} dari ${kelas.wajib} murid hadir.${Number.isFinite(rataSekolah) ? ` Rata-rata sekolah ${persenTeks(rataSekolah)}.` : ''}`}
            />
            <span className="kx-pr"><span className="kx-tg s">Sedang</span><Ikon nama="arr" /></span>
          </Link>
        </li>
      )}
      {izin && izin.murid !== null && izin.pegawai !== null && izin.murid + izin.pegawai > 0 && (
        <li>
          <div className="kx-pb" style={{ cursor: 'default' }}>
            <span className="kx-ico n"><Ikon nama="info" s={18} w={1.8} /></span>
            <Isi judul={`${izin.murid + izin.pegawai} izin menunggu keputusan`} teks={`${izin.murid} murid dan ${izin.pegawai} pegawai. Keputusan ada di admin sekolah${Number.isFinite(izin.tertua) && izin.tertua > 0 ? `, tertua menunggu ${izin.tertua} hari` : ''}.`} />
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
  izin: PropTypes.object, rataSekolah: PropTypes.number, memuat: PropTypes.bool, jabatan: PropTypes.string.isRequired, galatKelas: PropTypes.string, onUlangKelas: PropTypes.func, jendela: PropTypes.number, menunggu: PropTypes.bool,
};

export default KartuPerhatian;
