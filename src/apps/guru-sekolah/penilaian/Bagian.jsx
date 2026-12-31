// Bagian kecil menu Penilaian (rancangan penilaian.js): tombol kembali, tag status, batang kemajuan, kotak cari, keadaan
// kosong, dan pembungkus memuat atau gagal untuk satu daftar.
import PropTypes from 'prop-types';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import IkonGuru from '../desain/IkonGuru';
import { Memuat } from '../penilaian-bersama/HalamanPenilaian';
import { aksesHilang, uraiGalatNilai } from '../penilaian-bersama/galatPenilaian';
import { pesanLayar } from './aturanSesi';

export const TombolKembali = ({ onClick, label = 'Penilaian' }) => (
  <button type="button" className="pnl-kembali" onClick={onClick}>
    <IkonGuru nama="cl" s={16} />
    {label}
  </button>
);
TombolKembali.propTypes = { onClick: PropTypes.func.isRequired, label: PropTypes.string };

export const Tag = ({ teks, menonjol = false }) => <span className={menonjol ? 'pn-tag m' : 'pn-tag'}>{teks}</span>;
Tag.propTypes = { teks: PropTypes.string.isRequired, menonjol: PropTypes.bool };

export const Batang = ({ nilai, dari }) => (
  <span className="pn-bar" aria-hidden="true"><i style={{ width: `${dari ? Math.min(Math.round((nilai / dari) * 100), 100) : 0}%` }} /></span>
);
Batang.propTypes = { nilai: PropTypes.number.isRequired, dari: PropTypes.number.isRequired };

export const KotakCari = ({ label, value, onUbah }) => (
  <label className="kq">
    <IkonGuru nama="search" s={16} />
    <input className="inp" type="search" placeholder={label} aria-label={label} autoComplete="off" maxLength={100} value={value} onChange={(e) => onUbah(e.target.value)} />
  </label>
);
KotakCari.propTypes = { label: PropTypes.string.isRequired, value: PropTypes.string.isRequired, onUbah: PropTypes.func.isRequired };

export const Kosongan = ({ judul, teks, children }) => (
  <section className="kt pn-kosong">
    <span aria-hidden="true"><IkonGuru nama="doc" s={26} /></span>
    <b>{judul}</b>
    <p>{teks}</p>
    {children}
  </section>
);
Kosongan.propTypes = { judul: PropTypes.string.isRequired, teks: PropTypes.string.isRequired, children: PropTypes.node };

/**
 * Keadaan satu daftar (satu kueri atau lebih). Akses yang dicabut melepas data yang sudah dimuat; muat ulang yang gagal
 * biasa hanya diberi peringatan di atas data lama.
 */
export const IsiDaftar = ({ kueri, judulGagal, children }) => {
  const gagal = kueri.find((k) => k.isError);
  const galat = gagal ? uraiGalatNilai(gagal.error) : null;
  if (galat && (aksesHilang(gagal.error) || kueri.some((k) => !k.data))) {
    return galat.jenis === 'belum_ada'
      ? <div className="gp-note mute" role="status"><p>{galat.pesan}</p></div>
      : <GalatKp judul={judulGagal} pesan={pesanLayar(galat)} onUlang={() => kueri.forEach((k) => k.refetch())} />;
  }
  if (kueri.some((k) => !k.data)) return <Memuat tinggi={[44, 240, 240]} />;
  return (
    <>
      {galat && <div className="kx-er" role="alert">{`Daftar belum bisa dimuat lagi. ${pesanLayar(galat)}`}</div>}
      {children()}
    </>
  );
};
IsiDaftar.propTypes = { kueri: PropTypes.arrayOf(PropTypes.object).isRequired, judulGagal: PropTypes.string.isRequired, children: PropTypes.func.isRequired };
