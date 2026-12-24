// Potongan kecil Laporan Kalender Waka: tombol bersegmen, tag, batang persen, angka, dan keadaan satu sumber data.
import PropTypes from 'prop-types';
import IkonWaka from '../tampilan/IkonWaka.jsx';
import { KeadaanGagal, Rangka } from '../tampilan/Keadaan.jsx';
import { AMBANG_RENDAH } from './aturanLapkal.js';

/** Kelompok tombol `aria-pressed` (.lk-sg untuk tingkat, .lk-ms untuk lapisan dan tampilan). */
export const Pilihan = ({
  kelas, label, opsi, nilai, onPilih,
}) => (
  <div className={kelas} role="group" aria-label={label}>
    {opsi.map((o) => (
      <button type="button" key={o.nilai} aria-pressed={o.nilai === nilai} onClick={() => onPilih(o.nilai)}>{o.label}</button>
    ))}
  </div>
);
Pilihan.propTypes = {
  kelas: PropTypes.string.isRequired, label: PropTypes.string.isRequired, opsi: PropTypes.array.isRequired,
  nilai: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired, onPilih: PropTypes.func.isRequired,
};

export const Tag = ({ tag }) => (
  <span className={`lk-tg ${tag.kelas}`}>
    <IkonWaka nama={tag.ikon} s={14} w={2} />
    {tag.teks}
  </span>
);
Tag.propTypes = { tag: PropTypes.shape({ kelas: PropTypes.string, teks: PropTypes.string, ikon: PropTypes.string }).isRequired };

export const Batang = ({ persen, awas = false }) => (
  <span className={awas ? 'lk-pb w' : 'lk-pb'} aria-hidden="true">
    <i style={{ width: `${Math.max(0, Math.min(100, persen)).toFixed(1)}%` }} />
  </span>
);
Batang.propTypes = { persen: PropTypes.number.isRequired, awas: PropTypes.bool };

/** Sel persen: ikon peringatan di bawah ambang, batang di bawah angkanya. `persen` null = "-". `tanda` menimpa penilaian ambang. */
export const SelPersen = ({ label, persen, teks, tanda }) => {
  const rendah = tanda ?? (persen !== null && persen !== undefined && persen < AMBANG_RENDAH);
  return (
    <td className="lk-n lk-pc" data-l={label}>
      <span className="v">
        {rendah && <IkonWaka nama="alert" s={14} w={2} />}
        {teks}
      </span>
      <Batang persen={persen ?? 0} awas={rendah} />
    </td>
  );
};
SelPersen.propTypes = {
  label: PropTypes.string.isRequired, persen: PropTypes.number, teks: PropTypes.string.isRequired, tanda: PropTypes.bool,
};

export const Angka = ({ daftar }) => (
  <div className="lk-ts">
    {daftar.map((a) => (
      <div key={a.label} className={a.awas ? 'lk-m warn' : 'lk-m'}>
        <span className="l">{a.label}</span>
        <b>{a.nilai}</b>
        <small>{a.bantu}</small>
      </div>
    ))}
  </div>
);
Angka.propTypes = { daftar: PropTypes.array.isRequired };

export const AngkaMuat = () => (
  <div className="lk-ts" aria-busy="true">
    {[0, 1, 2, 3].map((i) => <Rangka key={i} tinggi={124} />)}
    <span className="vh" role="status">Memuat angka</span>
  </div>
);

/**
 * Keadaan satu sumber data: `{ memuat, galat, onUlang, kosong }`. `galat` = kalimat; `onUlang` kosong = tanpa tombol
 * (sedang menunggu batas laju atau pasti berulang). `kosong` = kalimat saat server tidak menghitung apa pun.
 */
export const Sumber = ({
  sumber, judul, rangka, children,
}) => {
  if (sumber.galat) return <KeadaanGagal judul={judul} pesan={sumber.galat} onUlang={sumber.onUlang} />;
  if (sumber.memuat) return rangka ?? <span className="sk" style={{ height: 220 }} role="status" aria-label="Memuat data" />;
  if (sumber.kosong) return <p className="lk-em">{sumber.kosong}</p>;
  return children();
};
Sumber.propTypes = {
  sumber: PropTypes.shape({
    memuat: PropTypes.bool, galat: PropTypes.string, onUlang: PropTypes.func, kosong: PropTypes.string,
  }).isRequired,
  judul: PropTypes.string.isRequired,
  rangka: PropTypes.node,
  children: PropTypes.func.isRequired,
};
