// Pilihan bulan: tahun dengan panah, 12 bulan dalam tiga kolom (nama utuh), dan kaki "Semua bulan" serta "Bulan ini".
// Judul tahun membuka kisi tahun supaya tahun yang jauh (tanggal lahir) tidak perlu ditekan satu per satu.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { BULAN_PANJANG } from './aturanPemilih.js';

export const Panah = ({ arah, label, disabled, onClick }) => (
  <button type="button" className="pm-gs" aria-label={label} disabled={disabled} onClick={onClick}>
    {arah < 0
      ? <IconChevronLeft size={18} stroke={2} aria-hidden="true" />
      : <IconChevronRight size={18} stroke={2} aria-hidden="true" />}
  </button>
);
Panah.propTypes = {
  arah: PropTypes.number.isRequired, label: PropTypes.string.isRequired, disabled: PropTypes.bool,
  onClick: PropTypes.func.isRequired,
};

const BARIS = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 };

/** Panah pindah di dalam kisi tombol berkelas `kelas`; butir nonaktif tidak menerima fokus. */
export const geserKisi = (e, kelas, loncatan) => {
  const langkah = loncatan[e.key];
  if (!langkah) return;
  e.preventDefault();
  e.stopPropagation();
  const semua = [...e.currentTarget.querySelectorAll(kelas)];
  const tujuan = semua[semua.indexOf(e.target) + langkah];
  if (tujuan && !tujuan.disabled) tujuan.focus();
};

const PanelBulan = ({
  nilai = '', awal, min, max, nonaktif, keterangan, bisaSemua = false, bulanIni, onPilih,
}) => {
  const acuan = nilai || awal || bulanIni || new Date().toISOString().slice(0, 7);
  const [tahun, setTahun] = useState(Number(acuan.slice(0, 4)));
  const [pilihTahun, setPilihTahun] = useState(false);
  const tahunMin = min ? Number(min.slice(0, 4)) : 1900;
  const tahunMax = max ? Number(max.slice(0, 4)) : 2100;
  const dasawarsa = tahun - (((tahun % 12) + 12) % 12);
  const mati = (ym) => Boolean((min && ym < min) || (max && ym > max) || nonaktif?.(ym));

  return (
    <>
      <div className="pm-bln">
        <Panah
          arah={-1}
          label={pilihTahun ? 'Dua belas tahun sebelumnya' : 'Tahun sebelumnya'}
          disabled={(pilihTahun ? dasawarsa : tahun) <= tahunMin}
          onClick={() => setTahun((t) => Math.max(tahunMin, t - (pilihTahun ? 12 : 1)))}
        />
        {pilihTahun ? (
          <b className="pm-judul" aria-live="polite">{`${dasawarsa} – ${dasawarsa + 11}`}</b>
        ) : (
          <button type="button" className="pm-judul" aria-live="polite" aria-label={`Tahun ${tahun}, pilih tahun`} onClick={() => setPilihTahun(true)}>
            {tahun}
          </button>
        )}
        <Panah
          arah={1}
          label={pilihTahun ? 'Dua belas tahun berikutnya' : 'Tahun berikutnya'}
          disabled={(pilihTahun ? dasawarsa + 11 : tahun) >= tahunMax}
          onClick={() => setTahun((t) => Math.min(tahunMax, t + (pilihTahun ? 12 : 1)))}
        />
      </div>
      {pilihTahun ? (
        <div className="pm-bls" role="group" aria-label="Tahun" onKeyDown={(e) => geserKisi(e, '.pm-bl', BARIS)}>
          {Array.from({ length: 12 }, (_, i) => dasawarsa + i).map((t) => (
            <button
              key={t}
              type="button"
              className="pm-bl"
              aria-pressed={t === tahun}
              disabled={t < tahunMin || t > tahunMax}
              onClick={() => { setTahun(t); setPilihTahun(false); }}
            >
              {t}
            </button>
          ))}
        </div>
      ) : (
        <div className="pm-bls" role="group" aria-label="Bulan" onKeyDown={(e) => geserKisi(e, '.pm-bl', BARIS)}>
          {BULAN_PANJANG.map((nama, i) => {
            const ym = `${tahun}-${String(i + 1).padStart(2, '0')}`;
            const kecil = keterangan?.(ym);
            return (
              <button
                key={nama}
                type="button"
                className={ym === bulanIni ? 'pm-bl kini' : 'pm-bl'}
                aria-pressed={ym === nilai}
                data-fokus={ym === nilai ? '' : undefined}
                disabled={mati(ym)}
                onClick={() => onPilih(ym)}
              >
                {nama}
                {kecil ? <small>{kecil}</small> : null}
              </button>
            );
          })}
        </div>
      )}
      {(bisaSemua || bulanIni) && !pilihTahun && (
        <div className="pm-kaki">
          {bisaSemua && <button type="button" className="pm-kosong" onClick={() => onPilih('')}>Semua bulan</button>}
          {bulanIni && <button type="button" className="pm-kosong" disabled={mati(bulanIni)} onClick={() => onPilih(bulanIni)}>Bulan ini</button>}
        </div>
      )}
    </>
  );
};

PanelBulan.propTypes = {
  nilai: PropTypes.string,
  awal: PropTypes.string,
  min: PropTypes.string,
  max: PropTypes.string,
  nonaktif: PropTypes.func,
  /** `(ym) => teks kecil di bawah nama bulan`, mis. "3 izin". */
  keterangan: PropTypes.func,
  bisaSemua: PropTypes.bool,
  bulanIni: PropTypes.string,
  onPilih: PropTypes.func.isRequired,
};

export default PanelBulan;
