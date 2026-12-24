// Kalender sebulan 272 px: Senin di kiri, Sabtu dan Minggu netral, hanya libur resmi yang merah. Satu sentuhan memilih.
// Judul bulan membuka pilihan bulan dan tahun (tanggal lahir berjarak puluhan tahun).
import { useState } from 'react';
import PropTypes from 'prop-types';
import {
  HARI_PENDEK, URUTAN_HARI, bulanDari, diLuarBatas, geserBulan, isiBulan, jepitTanggal, labelHari, namaBulanTahun, geserKisi,
} from './aturanPemilih.js';
import { tanggalKeYMD } from './formatPemilih.js';
import PanelBulan, { Panah } from './PanelBulan.jsx';

const BARIS = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

const sudahLibur = (libur, ymd) => {
  if (!libur) return false;
  if (typeof libur === 'function') return Boolean(libur(ymd));
  return libur.has ? libur.has(ymd) : libur.includes(ymd);
};

const PanelKalender = ({
  nilai = '', awal, min = '', max = '', hariIni, libur, nonaktif, bisaKosong = false, onPilih,
}) => {
  const titik = nilai || jepitTanggal(awal || hariIni || tanggalKeYMD(new Date()), min, max);
  const [bulan, setBulan] = useState(bulanDari(titik));
  const [pilihBulan, setPilihBulan] = useState(false);
  const { kosong, hari } = isiBulan(bulan);
  const mati = (h) => diLuarBatas(h.ymd, min, max) || Boolean(nonaktif?.(h.tanggal));
  // Butir yang menerima fokus lebih dulu: yang terpilih, lalu titik acuan, lalu hari pertama yang bisa dipilih.
  const fokus = (hari.find((h) => h.ymd === nilai && !mati(h))
    ?? hari.find((h) => h.ymd === titik && !mati(h))
    ?? hari.find((h) => !mati(h)))?.ymd;

  if (pilihBulan) {
    return (
      <PanelBulan
        nilai={bulan}
        min={min ? bulanDari(min) : undefined}
        max={max ? bulanDari(max) : undefined}
        onPilih={(ym) => { setBulan(ym); setPilihBulan(false); }}
      />
    );
  }

  return (
    <>
      <div className="pm-bln">
        <Panah arah={-1} label="Bulan sebelumnya" disabled={Boolean(min) && bulan <= bulanDari(min)} onClick={() => setBulan((b) => geserBulan(b, -1))} />
        <button type="button" className="pm-judul" aria-live="polite" aria-label={`${namaBulanTahun(bulan)}, pilih bulan dan tahun`} onClick={() => setPilihBulan(true)}>
          {namaBulanTahun(bulan)}
        </button>
        <Panah arah={1} label="Bulan berikutnya" disabled={Boolean(max) && bulan >= bulanDari(max)} onClick={() => setBulan((b) => geserBulan(b, 1))} />
      </div>
      <div className="pm-grid" role="radiogroup" aria-label="Tanggal" onKeyDown={(e) => geserKisi(e, '.pm-hr', BARIS)}>
        {URUTAN_HARI.map((i) => <small key={i} className="pm-kh" aria-hidden="true">{HARI_PENDEK[i]}</small>)}
        {Array.from({ length: kosong }, (_, i) => <span key={`k${i}`} />)}
        {hari.map((h) => {
          const merah = sudahLibur(libur, h.ymd);
          return (
            <button
              key={h.ymd}
              type="button"
              className={merah ? 'pm-hr libur' : 'pm-hr'}
              role="radio"
              aria-checked={h.ymd === nilai}
              aria-label={`${labelHari(h.tanggal)}${merah ? ', libur' : ''}`}
              data-fokus={h.ymd === fokus ? '' : undefined}
              tabIndex={h.ymd === fokus ? 0 : -1}
              disabled={mati(h)}
              onClick={() => onPilih(h.ymd)}
            >
              {h.angka}
            </button>
          );
        })}
      </div>
      {hariIni ? (
        <button type="button" className="pm-kosong" disabled={diLuarBatas(hariIni, min, max)} onClick={() => onPilih(hariIni)}>Hari ini</button>
      ) : bisaKosong && nilai ? (
        <button type="button" className="pm-kosong" onClick={() => onPilih('')}>Kosongkan</button>
      ) : null}
    </>
  );
};

PanelKalender.propTypes = {
  nilai: PropTypes.string,
  awal: PropTypes.string,
  min: PropTypes.string,
  max: PropTypes.string,
  /** Diisi untuk tombol tanggal di kepala halaman: menampilkan "Hari ini". */
  hariIni: PropTypes.string,
  /** Libur resmi (merah): Set, larik 'YYYY-MM-DD', atau fungsi. */
  libur: PropTypes.oneOfType([PropTypes.func, PropTypes.array, PropTypes.object]),
  /** `(Date) => boolean`: tanggal yang tidak bisa dipilih. */
  nonaktif: PropTypes.func,
  bisaKosong: PropTypes.bool,
  onPilih: PropTypes.func.isRequired,
};

export default PanelKalender;
