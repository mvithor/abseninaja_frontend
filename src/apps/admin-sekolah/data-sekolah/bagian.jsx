// Potongan bersama halaman Data Sekolah (rancangan Waka, dipakai juga Admin Sekolah dengan tombol kelolanya).
import PropTypes from 'prop-types';
import Bingkai from '../../../components/ui/Bingkai.jsx';
import Ikon from '../../../components/ui/Ikon.jsx';
import KeteranganSumber from '../../../components/ui/KeteranganSumber.jsx';
import { inisial } from '../../../layouts/admin-sekolah/gayaBersama.js';
import { pisahGelar } from './aturan.js';
import './dataSekolah.css';

export const BingkaiData = ({ children }) => (
  <Bingkai kelas="ds"><div className="ds-badan">{children}</div></Bingkai>
);
BingkaiData.propTypes = { children: PropTypes.node.isRequired };

/** Baris keterangan di bawah judul halaman, dengan tombol keterangan sumber. */
export const SubInfo = ({ teks, judul, info, sumber }) => (
  <span className="ds-sub">
    {teks}
    <KeteranganSumber judul={judul} teks={info} sumber={sumber} />
  </span>
);
SubInfo.propTypes = {
  teks: PropTypes.string.isRequired, judul: PropTypes.string.isRequired, info: PropTypes.string.isRequired, sumber: PropTypes.string,
};

export const TombolTambah = ({ label, onClick }) => (
  <button type="button" className="dabt utama" onClick={onClick}>
    <Ikon nama="tambah" s={16} w={2} />
    {label}
  </button>
);
TombolTambah.propTypes = { label: PropTypes.string.isRequired, onClick: PropTypes.func.isRequired };

/** Tombol ikon kelola (44 px) untuk Admin Sekolah. */
export const TombolIkon = ({ nama, d, label, onClick, disabled = false, bahaya = false }) => (
  <button type="button" className={bahaya ? 'wib ds-bahaya' : 'wib'} aria-label={label} title={label} onClick={onClick} disabled={disabled}>
    <Ikon nama={nama} d={d} s={18} />
  </button>
);
TombolIkon.propTypes = {
  nama: PropTypes.string, d: PropTypes.string, label: PropTypes.string.isRequired, onClick: PropTypes.func.isRequired,
  disabled: PropTypes.bool, bahaya: PropTypes.bool,
};

export const NamaGelar = ({ nama }) => {
  const [pokok, gelar] = pisahGelar(nama);
  return gelar ? <>{pokok} <span className="ds-gelar">{gelar}</span></> : pokok;
};
NamaGelar.propTypes = { nama: PropTypes.string };

export const BelumAda = ({ teks = 'Belum ada', tenang = false }) => <span className={tenang ? 'ds-tenang' : 'ds-belum'}>{teks}</span>;
BelumAda.propTypes = { teks: PropTypes.string, tenang: PropTypes.bool };

export const Inisial = ({ nama }) => (
  <span className={nama ? 'avt ds-av' : 'avt ds-av nihil'} aria-hidden="true">{nama ? inisial(nama) : '?'}</span>
);
Inisial.propTypes = { nama: PropTypes.string };

export const KartuAngka = ({ label, nilai, ket }) => (
  <div className="ds-angka">
    <span>{label}</span>
    <b>{nilai}</b>
    <small>{ket}</small>
  </div>
);
KartuAngka.propTypes = { label: PropTypes.string.isRequired, nilai: PropTypes.node.isRequired, ket: PropTypes.node };
