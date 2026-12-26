// Batang "tidak hadir per hari" (.kx-chw rancangan `drawChart`): digambar menurut ukuran wadahnya, yang diatur gaya.
import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { namaHari } from '../../admin-sekolah/dasbor/aturan/waktu.js';
import { labelHariPendek } from './aturanRingkasan.js';

const ATAS = 22;

const AWAL = Object.freeze({ lebar: 600, tinggi: 220 });

const useUkuran = () => {
  const ref = useRef(null);
  const [ukuran, setUkuran] = useState(AWAL);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const pengamat = new ResizeObserver(([entri]) => {
      const { width, height } = entri.contentRect;
      if (width > 0 && height > 0) setUkuran({ lebar: width, tinggi: height });
    });
    pengamat.observe(el);
    return () => pengamat.disconnect();
  }, []);
  return [ref, ukuran];
};

/** `onPilih` (opsional): batang bisa diklik; `dipilih` tanggal yang sedang ditampilkan di bawah grafik. */
const GrafikBatang = ({ batang, dipilih: tanggalPilih, onPilih }) => {
  const [ref, { lebar, tinggi: TINGGI }] = useUkuran();
  const [aktif, setAktif] = useState(null);
  const n = batang.length;
  const kolom = lebar / n;
  const terbesar = Math.max(0, ...batang.map((b) => b.absen ?? 0));
  // Sumbu naik per 30 murid; sekolah kecil memakai kelipatan 4 supaya angkanya bulat.
  const langkah = terbesar > 20 ? 30 : 4;
  const atas = Math.max(langkah, Math.ceil((terbesar * 1.12) / langkah) * langkah);
  const y = (v) => ATAS + (1 - v / atas) * (TINGGI - ATAS - 1);
  const lebarBatang = Math.min(n > 14 ? kolom * 0.58 : 44, kolom * 0.58);
  const terakhir = tanggalPilih
    ? batang.findIndex((b) => b.tanggal === tanggalPilih)
    : batang.reduce((i, b, k) => (b.absen === null ? i : k), -1);
  const garis = [atas, atas / 2, 0];
  const lompat = Math.max(1, Math.ceil(36 / kolom));
  const dipilih = aktif === null ? null : batang[aktif];

  return (
    <div className={`kx-chw${onPilih ? ' pick' : ''}`} onMouseLeave={() => setAktif(null)}>
      <div className="kx-A" ref={ref}>
        <svg width={lebar} height={TINGGI} viewBox={`0 0 ${lebar} ${TINGGI}`} aria-hidden="true">
          {garis.map((g) => (
            <line key={g} x1="0" x2={lebar} y1={y(g)} y2={y(g)} stroke={g === 0 ? 'var(--gr)' : 'var(--garis-halus)'} strokeWidth="1" />
          ))}
          {/* Libur berarsir dan tanpa data berbingkai putus-putus: dibedakan bukan hanya oleh warna. */}
          <defs>
            <pattern id="kp-arsir" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="7" height="7" fill="var(--kb)" />
              <line x1="0" y1="0" x2="0" y2="7" stroke="var(--gr)" strokeWidth="2.5" />
            </pattern>
          </defs>
          {batang.map((b, i) => {
            const tengah = (i + 0.5) * kolom;
            if (b.libur) return <rect key={b.tanggal} x={tengah - kolom * 0.42} y={y(atas)} width={kolom * 0.84} height={y(0) - y(atas)} rx="6" fill="url(#kp-arsir)" />;
            if (b.absen === null) {
              return <rect key={b.tanggal} x={tengah - kolom * 0.42} y={y(atas)} width={kolom * 0.84} height={y(0) - y(atas)} rx="6" fill="none" stroke="var(--t4)" strokeDasharray="4 4" />;
            }
            const tinggi = Math.max(3, y(0) - y(b.absen));
            const r = Math.min(8, lebarBatang / 2, tinggi);
            const x = tengah - lebarBatang / 2;
            // Batang nol tetap terlihat di atas sumbu, tidak melewatinya.
            const puncak = y(0) - tinggi;
            return (
              <g key={b.tanggal}>
                <path
                  className={`kxb${i === terakhir ? ' t' : ''}${i === aktif ? ' h' : ''}`}
                  d={`M${x} ${puncak + tinggi}V${puncak + r}Q${x} ${puncak} ${x + r} ${puncak}H${x + lebarBatang - r}Q${x + lebarBatang} ${puncak} ${x + lebarBatang} ${puncak + r}V${puncak + tinggi}Z`}
                />
                {(n <= 7 || i === terakhir) && (
                  <text x={Math.min(tengah, lebar - 12)} y={puncak - 7} textAnchor="middle" fontFamily="Open Sans,sans-serif" fontWeight="600" fontSize="13" fill="var(--t9)">{b.absen}</text>
                )}
              </g>
            );
          })}
        </svg>
        <div className="kx-ya">{garis.map((g) => <span key={g} style={{ top: y(g) }}>{Math.round(g)}</span>)}</div>
      </div>
      <div className="kx-X">
        {batang.map((b, i) => (
          <div key={b.tanggal} style={{ visibility: (n - 1 - i) % lompat === 0 ? 'visible' : 'hidden' }}>
            {n <= 14 && <>{namaHari(b.tanggal).slice(0, 3)}<br /></>}
            {Number(b.tanggal.slice(8, 10))}
          </div>
        ))}
      </div>
      <div className="kx-cols">
        {batang.map((b, i) => (
          <div
            key={b.tanggal}
            className={`kx-col${i === aktif ? ' on' : ''}`}
            tabIndex={0}
            role={onPilih ? 'button' : 'img'}
            onClick={onPilih ? () => onPilih(b.tanggal) : undefined}
            onKeyDown={onPilih ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPilih(b.tanggal); } } : undefined}
            aria-label={b.absen === null
              ? `${labelHariPendek(b.tanggal)}: ${b.libur ? 'libur' : 'belum ada data'}`
              : `${labelHariPendek(b.tanggal)}${b.sementara ? ' (sementara)' : ''}: sakit ${b.sakit ?? 0}, izin ${b.izin ?? 0}, tanpa keterangan ${b.alpa ?? 0}`}
            onMouseEnter={() => setAktif(i)}
            onFocus={() => setAktif(i)}
            onBlur={() => setAktif(null)}
          />
        ))}
      </div>
      {dipilih && (
        <div className="kx-tip" style={{ left: Math.max(44, Math.min((aktif + 0.5) * kolom + 52, lebar - 190)), top: 6 }}>
          <b>{`${dipilih.label}${dipilih.sementara && dipilih.absen !== null ? ' (sementara)' : ''}`}</b>
          {dipilih.absen === null ? <div><span>{dipilih.libur ? 'Libur' : 'Belum ada data'}</span></div> : (
            <>
              <div><span>Sakit</span>{dipilih.sakit ?? 0}</div>
              <div><span>Izin</span>{dipilih.izin ?? 0}</div>
              <div><span>Tanpa keterangan</span>{dipilih.alpa ?? 0}</div>
              <div className="tt"><span>Tidak hadir</span><span>{`${dipilih.absen} murid`}</span></div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

GrafikBatang.propTypes = { batang: PropTypes.arrayOf(PropTypes.object).isRequired, dipilih: PropTypes.string, onPilih: PropTypes.func };

export default GrafikBatang;
