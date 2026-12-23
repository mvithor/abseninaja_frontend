// Keadaan halaman dan kartu menurut rancangan: memuat (.sk), gagal (.err), kosong (.wok), dan semester arsip (.dant).
import PropTypes from 'prop-types';
import IkonWaka from './IkonWaka.jsx';

/** Satu balok berkilau; susun beberapa di dalam `.kt wskl` untuk rangka halaman. */
export const Rangka = ({ tinggi = 52, lebar = '100%' }) => (
  <span className="sk" aria-hidden="true" style={{ height: tinggi, width: lebar }} />
);
Rangka.propTypes = {
  tinggi: PropTypes.number, lebar: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
};

/** Rangka satu kartu; `teks` dibacakan pembaca layar. */
export const KeadaanMuat = ({ teks = 'Memuat data', baris = 3 }) => (
  <div className="kt wskl">
    <Rangka tinggi={22} lebar="40%" />
    {Array.from({ length: baris }, (_, i) => <Rangka key={i} />)}
    <span className="vh" role="status">{teks}</span>
  </div>
);
KeadaanMuat.propTypes = { teks: PropTypes.string, baris: PropTypes.number };

/** `onUlang` kosong = tanpa tombol (mis. galat yang pasti berulang). */
export const KeadaanGagal = ({ judul, pesan = 'Koneksi ke server terputus. Coba lagi beberapa saat.', onUlang }) => (
  <div className="err" role="alert">
    <span className="ico"><IkonWaka nama="alert" s={24} /></span>
    <div className="tx"><b>{judul}</b>{pesan}</div>
    {onUlang && (
      <button type="button" className="btn" onClick={onUlang}>
        <IkonWaka nama="ulang" s={16} />
        Coba lagi
      </button>
    )}
  </div>
);
KeadaanGagal.propTypes = { judul: PropTypes.string.isRequired, pesan: PropTypes.string, onUlang: PropTypes.func };

/** Kosong di dalam kartu. `ikon`: nama di IkonWaka; `children`: tombol aksi opsional. */
export const KeadaanKosong = ({ judul, teks, ikon = 'check', children }) => (
  <div className="wok">
    <span aria-hidden="true"><IkonWaka nama={ikon} s={22} w={2} /></span>
    <b>{judul}</b>
    {teks && <p>{teks}</p>}
    {children}
  </div>
);
KeadaanKosong.propTypes = {
  judul: PropTypes.string.isRequired, teks: PropTypes.node, ikon: PropTypes.string, children: PropTypes.node,
};

/** Keadaan "belum ada penugasan guru" yang dipakai beberapa halaman. */
export const KartuTanpaPenugasan = () => (
  <section className="kt">
    <KeadaanKosong
      judul="Belum ada penugasan guru di semester ini"
      teks="Perangkat ajar yang perlu dipantau muncul setelah Admin Sekolah mengisi penugasan mata pelajaran."
    />
  </section>
);

/** Di atas isi halaman saat semester terpilih sudah diarsipkan. `onBukaArsip` kosong = tanpa tombol (halaman Arsip). */
export const BannerArsip = ({ onBukaArsip, teks = 'Semester arsip. Validasi dan tenggat tidak bisa diubah.' }) => (
  <div className="dant">
    <span>
      <IkonWaka nama="arsip" />
      {teks}
    </span>
    {onBukaArsip && <button type="button" className="dabt lunak" onClick={onBukaArsip}>Buka arsip</button>}
  </div>
);
BannerArsip.propTypes = { onBukaArsip: PropTypes.func, teks: PropTypes.string };
