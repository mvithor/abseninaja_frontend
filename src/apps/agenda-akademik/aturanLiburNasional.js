// Aturan murni libur nasional (layar super admin): pilihan isian, pemeriksaan, tempel massal, dan kehati-hatian
// tanggal. Libur nasional berlaku lintas sekolah, jadi salah ketik tanggal menolak scan di banyak sekolah sekaligus.

import { adalahYMD, formatTanggal, selisihHari } from './aturanAgenda.js';

export const JENIS_LIBUR = Object.freeze([
  { nilai: 'LIBUR_NASIONAL', label: 'Libur nasional' },
  { nilai: 'CUTI_BERSAMA', label: 'Cuti bersama' },
]);

// '' pada isian berarti semua sekolah (dikirim sebagai null).
export const NAUNGAN = Object.freeze([
  { nilai: '', label: 'Semua sekolah' },
  { nilai: 'KEMENDIKBUD', label: 'Sekolah naungan Kemendikbud' },
  { nilai: 'KEMENAG', label: 'Madrasah naungan Kemenag' },
]);

export const labelJenisLibur = (jenis) => JENIS_LIBUR.find((j) => j.nilai === jenis)?.label ?? jenis;
export const labelNaungan = (naungan) => NAUNGAN.find((n) => n.nilai === (naungan ?? ''))?.label ?? naungan;

/** Nama cadangan bila server mengirim nama kosong, `null`, atau hanya spasi, agar tidak tampil atau terbaca "null". */
export const NAMA_LIBUR_CADANGAN = 'Libur nasional';
/** Nama libur untuk ditampilkan atau dibacakan; yang berisi dipakai apa adanya, selain itu `NAMA_LIBUR_CADANGAN`. */
export const namaLiburTampil = (nama) => String(nama ?? '').trim() || NAMA_LIBUR_CADANGAN;

export const PANJANG_NAMA = Object.freeze({ min: 3, maks: 200 });
export const PANJANG_SUMBER_MAKS = 100;
// Server menghitung "hari ini" untuk konfirmasi libur nasional di zona paling timur.
export const ZONA_LIBUR = 'Asia/Jayapura';

/** Tahun yang diterima server: tahun lalu sampai dua tahun ke depan. */
export const batasTahun = (hariIni) => {
  const tahun = Number(hariIni.slice(0, 4));
  return { min: tahun - 1, maks: tahun + 2 };
};
export const BUTIR_MASSAL_MAKS = 60;
export const HARI_DEKAT = 7;

export function isianLibur(libur) {
  return {
    tanggal: libur?.tanggal ?? '',
    jenis: libur?.jenis ?? 'LIBUR_NASIONAL',
    nama: libur?.nama ?? '',
    berlaku_naungan: libur?.berlaku_naungan ?? '',
    sumber: libur?.sumber ?? '',
  };
}

export function validasiLibur(isian) {
  const galat = {};
  if (!adalahYMD(isian.tanggal)) galat.tanggal = 'Isi tanggal libur.';
  const nama = isian.nama.trim();
  if (nama.length < PANJANG_NAMA.min) galat.nama = `Nama libur minimal ${PANJANG_NAMA.min} huruf.`;
  else if (nama.length > PANJANG_NAMA.maks) galat.nama = `Nama maksimal ${PANJANG_NAMA.maks} huruf.`;
  if (!JENIS_LIBUR.some((j) => j.nilai === isian.jenis)) galat.jenis = 'Pilih jenis libur.';
  return galat;
}

export function susunBadanLibur(isian) {
  const sumber = isian.sumber?.trim();
  return {
    tanggal: isian.tanggal,
    jenis: isian.jenis,
    nama: isian.nama.trim(),
    berlaku_naungan: isian.berlaku_naungan || null,
    // PUT tanpa `sumber` mengembalikannya ke bawaan server, jadi nilai yang ada selalu ikut dikirim.
    ...(sumber ? { sumber } : {}),
  };
}

const KATA_JENIS = {
  '': 'LIBUR_NASIONAL',
  libur: 'LIBUR_NASIONAL',
  'libur nasional': 'LIBUR_NASIONAL',
  cuti: 'CUTI_BERSAMA',
  'cuti bersama': 'CUTI_BERSAMA',
};
const KATA_NAUNGAN = { '': null, semua: null, 'semua sekolah': null, kemendikbud: 'KEMENDIKBUD', kemenag: 'KEMENAG' };

const kataBaku = (teks = '') => teks.toLowerCase().replace(/_/g, ' ').replace(/\s+/g, ' ').trim();

// Menerima 2027-01-01 atau 01/01/2027 (juga dengan tanda hubung, hari lebih dulu).
function bacaTanggal(teks) {
  if (adalahYMD(teks)) return teks;
  const cocok = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(teks);
  if (!cocok) return null;
  const hasil = `${cocok[3]}-${cocok[2].padStart(2, '0')}-${cocok[1].padStart(2, '0')}`;
  return adalahYMD(hasil) ? hasil : null;
}

/**
 * Membaca tempelan: satu libur per baris, kolom dipisah tab (salinan dari lembar kerja), titik koma, atau garis
 * tegak. Urutan kolom: tanggal, nama, jenis (opsional), cakupan (opsional). Koma tidak memisahkan karena sering
 * muncul di nama hari raya.
 * @returns {{ butir: object[], galat: string[] }} Bila `galat` berisi, tidak ada yang boleh dikirim.
 */
export function uraiTempelan(teks) {
  const butir = [];
  const galat = [];
  const sudahAda = new Map();

  teks.split(/\r?\n/).forEach((baris, indeks) => {
    if (!baris.trim()) return;
    const nomor = indeks + 1;
    const salah = (pesan) => galat.push(`Baris ${nomor}: ${pesan}`);
    const kolom = baris.split(/[\t;|]/).map((k) => k.trim());
    if (kolom.length < 2) { salah('pisahkan tanggal dan nama dengan titik koma.'); return; }
    if (kolom.length > 4) { salah('terlalu banyak kolom.'); return; }

    const [teksTanggal, nama, teksJenis = '', teksNaungan = ''] = kolom;
    const tanggal = bacaTanggal(teksTanggal);
    const jenis = KATA_JENIS[kataBaku(teksJenis)];
    const naungan = KATA_NAUNGAN[kataBaku(teksNaungan)];
    if (!tanggal) { salah(`tanggal "${teksTanggal}" tidak dikenali. Contoh: 2027-01-01 atau 01/01/2027.`); return; }
    if (nama.length < PANJANG_NAMA.min) { salah(`nama libur minimal ${PANJANG_NAMA.min} huruf.`); return; }
    if (nama.length > PANJANG_NAMA.maks) { salah(`nama maksimal ${PANJANG_NAMA.maks} huruf.`); return; }
    if (jenis === undefined) { salah(`jenis "${teksJenis}" tidak dikenali. Isi libur nasional atau cuti bersama.`); return; }
    if (naungan === undefined) { salah(`cakupan "${teksNaungan}" tidak dikenali. Isi semua, kemendikbud, atau kemenag.`); return; }

    const kunci = `${tanggal}|${jenis}|${naungan}`;
    if (sudahAda.has(kunci)) { salah(`sama dengan baris ${sudahAda.get(kunci)}.`); return; }
    sudahAda.set(kunci, nomor);
    butir.push({ tanggal, jenis, nama, berlaku_naungan: naungan });
  });

  if (butir.length > BUTIR_MASSAL_MAKS) {
    galat.push(`Maksimal ${BUTIR_MASSAL_MAKS} libur sekali tempel. Ada ${butir.length}.`);
  }
  return { butir, galat };
}

const sebutTanggal = (daftar) => {
  const unik = [...new Set(daftar)].sort();
  const tampil = unik.slice(0, 3).map((t) => formatTanggal(t, { denganHari: false })).join(', ');
  return unik.length > 3 ? `${tampil}, dan ${unik.length - 3} tanggal lain` : tampil;
};

/** Peringatan bila ada tanggal yang sudah lewat atau jatuh dalam tujuh hari ke depan; null bila tidak ada. */
export function peringatanTanggal(daftarTanggal, hariIni) {
  const sah = daftarTanggal.filter(adalahYMD);
  const lampau = sah.filter((t) => t < hariIni);
  const dekat = sah.filter((t) => t >= hariIni && selisihHari(hariIni, t) <= HARI_DEKAT);
  const kalimat = [];
  if (lampau.length > 0) kalimat.push(`Tanggal yang sudah lewat: ${sebutTanggal(lampau)}.`);
  if (dekat.length > 0) kalimat.push(`Tanggal dalam ${HARI_DEKAT} hari ke depan: ${sebutTanggal(dekat)}.`);
  if (kalimat.length === 0) return null;
  return `${kalimat.join(' ')} Perubahan ini langsung berlaku di semua sekolah yang tercakup, termasuk scan gerbang.`;
}
