// Teks waktu pada kartu dan dialog buka kunci, menurut jam sekolah. Aturan murni.
import { isDeadlineLewat } from '../../../../components/perangkat-ajar/perangkatAjarConfig.js';
import { tanggalDiSekolah } from '../../../../utils/waktuSekolah.js';
import { zonaSah } from '../../../admin-sekolah/dasbor/aturan/waktu.js';
import { hariKe, tglPendek, tglTampil } from '../../deadline/aturanTenggat.js';

const jamDi = (iso, zona) => new Intl.DateTimeFormat('id-ID', {
  timeZone: zonaSah(zona), hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
}).format(new Date(iso)).replace(':', '.');

/** Hari penuh sejak diminta; `lama` mulai hari ketiga. */
export const umurPermintaan = (dimintaPada, hariIni, zona) => {
  const tanggal = tanggalDiSekolah(dimintaPada, zona);
  if (!tanggal) return null;
  const hari = Math.max(0, hariKe(hariIni) - hariKe(tanggal));
  return { hari, lama: hari >= 3 };
};

/** "20 Des, 13.40" */
export const teksDiminta = (dimintaPada, zona) => {
  const tanggal = tanggalDiSekolah(dimintaPada, zona);
  return tanggal ? `${tglPendek(tanggal)}, ${jamDi(dimintaPada, zona)}` : '-';
};

/** "Tenggat 30 Nov 2026, 23.59" */
export const teksTenggat = (tenggat, zona) => {
  const tanggal = tanggalDiSekolah(tenggat, zona);
  return tanggal ? `Tenggat ${tglTampil(tanggal)}, ${jamDi(tenggat, zona)}` : 'Belum ada tenggat';
};

/** "lewat 20 hari" */
export const teksLewat = (tenggat, hariIni, zona, sekarang = new Date()) => {
  const tanggal = tanggalDiSekolah(tenggat, zona);
  if (!tanggal) return '';
  const hari = hariKe(hariIni) - hariKe(tanggal);
  if (hari > 0) return `lewat ${hari} hari`;
  return isDeadlineLewat(tenggat, sekarang) ? 'lewat hari ini' : 'belum lewat';
};
