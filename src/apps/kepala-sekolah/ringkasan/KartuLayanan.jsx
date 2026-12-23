// Kartu PMB dan Pengaduan BK. Kuota, gelombang, dan pendaftar baru menunggu K3; selesai dan rata-rata lama BK tidak tersedia.
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import Ikon from '../desain/Ikon.jsx';
import Kartu from '../desain/Kartu.jsx';
import { URL_KEPSEK, namaPeriode } from '../aturanKepalaSekolah.js';

const Kotak = ({ label, ikon, nada, nilai, ket }) => (
  <div className="kx-bx1">
    <span className="l"><span className={`ti ${nada}`}><Ikon nama={ikon} w={1.9} /></span>{label}</span>
    <b>{nilai ?? '-'}</b>
    {ket && <small>{ket}</small>}
  </div>
);
Kotak.propTypes = { label: PropTypes.string.isRequired, ikon: PropTypes.string.isRequired, nada: PropTypes.string.isRequired, nilai: PropTypes.number, ket: PropTypes.string };

export const KartuPmb = ({ pmb, memuat, galat, onUlang, diperbarui }) => (
  <Kartu
    judul="PMB"
    sub={pmb?.aktif ? namaPeriode(pmb.periode) : undefined}
    kelas="kx-6"
    memuat={memuat}
    galat={galat}
    onUlang={onUlang}
    kanan={pmb?.aktif && <span className="kx-tgl">Dibuka</span>}
    kaki={pmb?.aktif && (
      <div className="kx-ft"><span>{diperbarui}</span><Link className="kx-lk" to={URL_KEPSEK.pmb}>Lihat PMB <Ikon nama="arr" /></Link></div>
    )}
  >
    {pmb?.aktif ? (
      <div className="kx-bxs">
        <Kotak label="Pendaftar" ikon="userp" nada="m" nilai={pmb.total} />
        <Kotak label="Menunggu verifikasi" ikon="clock" nada="w" nilai={pmb.menunggu} ket="Perlu diperiksa panitia" />
        <Kotak label="Diterima" ikon="okc" nada="s" nilai={pmb.diterima} />
      </div>
    ) : (
      <div className="kx-ok"><span className="ico"><Ikon nama="cal" s={22} w={1.8} /></span><b>Tidak ada periode PMB aktif</b></div>
    )}
  </Kartu>
);
KartuPmb.propTypes = { pmb: PropTypes.object, memuat: PropTypes.bool, galat: PropTypes.string, onUlang: PropTypes.func, diperbarui: PropTypes.string };

export const KartuBk = ({ terbuka, diproses, memuat, galat, onUlang, diperbarui }) => (
  <Kartu
    judul="Pengaduan BK"
    sub="Hanya jumlah. Isi pengaduan tidak ditampilkan."
    kelas="kx-6"
    memuat={memuat}
    galat={galat}
    onUlang={onUlang}
    kaki={<div className="kx-ft"><span>{diperbarui}</span></div>}
  >
    <div className="kx-bxs">
      <Kotak label="Terbuka" ikon="alc" nada="r" nilai={terbuka} ket={terbuka === null || terbuka === undefined ? 'Belum ada data' : terbuka === 0 ? 'Tidak ada yang terbuka' : 'Sedang menunggu ditangani'} />
      <Kotak label="Diproses" ikon="clock" nada="w" nilai={diproses} />
    </div>
  </Kartu>
);
KartuBk.propTypes = { terbuka: PropTypes.number, diproses: PropTypes.number, memuat: PropTypes.bool, galat: PropTypes.string, onUlang: PropTypes.func, diperbarui: PropTypes.string };
