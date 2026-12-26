// Tanggal, jam, dan keadaan pengingat. Tanggal dan jam menurut sekolah (`meta`), bukan zona perangkat. Tanpa React.
import { adalahYMD, geserHari } from '../../agenda-akademik/aturanAgenda.js';
import { jamBerzona, jamTampil, judulTanggal, labelZona, menitDariJam, tanggalPendek, zonaSah, namaHari } from '../dasbor/aturan/waktu.js';

export { jamBerzona, jamTampil, judulTanggal, labelZona, menitDariJam, zonaSah };

/** 'YYYY-MM-DD' yang benar-benar ada di kalender, selain itu null. */
export const tanggalSah = (teks) => (adalahYMD(teks) ? teks : null);
/** Hitungan kalender murni (UTC), jadi tidak terpeleset oleh zona atau pergantian jam perangkat. */
export const geserTanggal = (ymd, jumlah) => geserHari(ymd, jumlah);

/** 'Senin, 25 Jan 2027'; '' bila tidak sah. */
export const tanggalRingkas = (ymd) => (adalahYMD(ymd) ? `${namaHari(ymd)}, ${tanggalPendek(ymd)} ${ymd.slice(0, 4)}` : '');

/** Cap waktu server menjadi 'HH:mm' (atau 'HH.mm') di zona sekolah; '' bila tidak sah. */
export const jamDiZona = (zona, waktu, pemisah = ':') => jamBerzona(zona, waktu).split(' ')[0].replace('.', pemisah);

/** '08:30' menjadi '08.30'. */
export const jamTitik = (jam) => jamTampil(jam).replace(':', '.');

export const adalahHariIni = (meta) => Boolean(meta?.tanggal) && meta.tanggal === meta.hariIni;

/** Menit sejak sesi berakhir menurut jam server; null bila bukan hari ini atau belum berakhir. */
export function lewatMenit(sesi, meta) {
  if (!adalahHariIni(meta)) return null;
  const kini = menitDariJam(meta.jamServer);
  const selesai = menitDariJam(sesi.jamSelesai);
  return kini === null || selesai === null || kini < selesai ? null : kini - selesai;
}

/** '3 jam', '1 jam 5 menit', '12 menit'. */
export function teksLama(menit) {
  if (menit < 1) return 'kurang dari 1 menit';
  const jam = Math.floor(menit / 60);
  const sisa = menit % 60;
  return [jam && `${jam} jam`, sisa && `${sisa} menit`].filter(Boolean).join(' ');
}

// Sesi berstatus ini tidak pernah bisa diingatkan, apa pun isi bidang lainnya.
const TANPA_PENGINGAT = new Set(['sudah_diisi', 'guru_nonaktif', 'guru_berhalangan']);
const TANPA_TOMBOL = Object.freeze({ jenis: 'tanpa' });

// Kecualinya blok yang sebagian jamnya digantikan: "sudah diisi" bisa berasal dari jam pengganti saja, sementara jam guru
// asal masih kosong dan server masih membolehkan pengingatnya.
const diisiSebagian = (sesi) => sesi.status === 'sudah_diisi' && sesi.penggantian?.lengkap === false;

/**
 * Keadaan tombol pengingat. Server yang memutuskan lewat `bisaDiingatkan` dan `bolehLagiPada`.
 * `{ jenis: 'boleh' | 'tunggu' | 'tanpa', diingatkanPada?, bolehLagiPada? }`
 */
export function keadaanIngatkan(sesi, sekarangMs = Date.now()) {
  if (TANPA_PENGINGAT.has(sesi.status) && !diisiSebagian(sesi)) return TANPA_TOMBOL;
  const { diingatkanPada, bolehLagiPada } = sesi;
  if (Date.parse(bolehLagiPada ?? '') > sekarangMs) return { jenis: 'tunggu', diingatkanPada, bolehLagiPada };
  return sesi.bisaDiingatkan ? { jenis: 'boleh', diingatkanPada } : TANPA_TOMBOL;
}
