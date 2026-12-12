// Fungsi murni kalender Bulan Libur Nasional (super admin): tahun yang perlu dimuat untuk satu kisi, pembentukan
// chip dari daftar libur, peta tanggal ke chip, dan pembacaan klik atau seretan tanggal. Tanpa React dan tanpa
// axios. Tanggal data selalu 'YYYY-MM-DD'; objek Date hanya dibuat untuk react-big-calendar (00:00 lokal).
// Data hanya dari daftar libur per tahun (`ambilLiburNasional`): super admin tidak memakai kalender per sekolah.

import {
  adalahYMD, formatTanggal, geserBulan, geserHari,
} from '../../../agenda-akademik/aturanAgenda.js';
import { NAMA_LIBUR_CADANGAN, isianLibur, namaLiburTampil } from '../../../agenda-akademik/aturanLiburNasional.js';
import { keDate, keYMD, rentangKisi } from '../../../admin-sekolah/agenda-akademik/Kalender/susunKalender.js';

/** Kunci `localStorage` pilihan tampilan; berbeda dari milik admin sekolah agar keduanya tidak saling menimpa. */
export const KUNCI_TAMPILAN_LIBUR = 'libur-nasional:tampilan';

// Definisinya di aturanLiburNasional.js (dipakai juga tabel dan dialog hapus); diekspor ulang agar impor lama tetap sah.
export { NAMA_LIBUR_CADANGAN };

// Satu gaya untuk keduanya: yang membedakan hanya nama aksesibel dan detail dialog.
const TAMPILAN_LIBUR = Object.freeze({ ikon: 'IconCalendarOff', warna: 'error' });

const adalahCuti = (jenis) => jenis === 'CUTI_BERSAMA';
const labelJenisChip = (jenis) => (adalahCuti(jenis) ? 'Cuti bersama' : 'Libur nasional');

const namaLiburAtauCadangan = namaLiburTampil;

/**
 * Tahun yang harus dimuat untuk kisi bulan itu. Kisi enam pekan dapat melewati batas tahun (Desember memuat 1 Januari,
 * Januari memuat akhir Desember), jadi paling banyak dua tahun, dan hanya tahun dalam `batas` ({ min, maks }) yang
 * diterima server. Hasilnya terurut dan tanpa kembar.
 */
export function tahunKisi(bulan, batas) {
  const { dari, sampai } = rentangKisi(bulan);
  const tahun = new Set([Number(dari.slice(0, 4)), Number(sampai.slice(0, 4))]);
  return [...tahun].filter((t) => t >= batas.min && t <= batas.maks).sort((a, b) => a - b);
}

/**
 * Tahun yang dimuat untuk tampilan saat ini. Bulan: tahun-tahun kisi. Tabel dan Tahun: satu tahun dari bulan yang
 * dipilih, sama dengan layar tabel sebelumnya (satu panggilan per tahun, kunci kueri yang sama).
 */
export function tahunUntukTampilan({ tampilan, bulan, batas }) {
  if (tampilan === 'tabel' || tampilan === 'tahun') return [Number(bulan.slice(0, 4))];
  return tahunKisi(bulan, batas);
}

/** Menggabung daftar libur beberapa tahun menjadi satu; baris yang sama (id atau tanggal, jenis, cakupan) dihitung sekali. */
export function gabungLibur(...daftarPerTahun) {
  const sudah = new Set();
  const hasil = [];
  for (const daftar of daftarPerTahun) {
    for (const l of Array.isArray(daftar) ? daftar : []) {
      if (!l) continue;
      const kunci = l.id != null ? `id:${l.id}` : `${l.tanggal}|${l.jenis}|${l.berlaku_naungan ?? ''}`;
      if (sudah.has(kunci)) continue;
      sudah.add(kunci);
      hasil.push(l);
    }
  }
  return hasil;
}

/** Nama aksesibel chip: "Libur nasional, {nama}, {tanggal}" atau "Cuti bersama, {nama}, {tanggal}". */
export const namaChipLibur = (jenis, nama, tanggal) => `${labelJenisChip(jenis)}, ${nama}, ${formatTanggal(tanggal)}`;

/**
 * Chip kalender dari daftar libur server: terurut menurut tanggal (libur nasional sebelum cuti bersama pada tanggal
 * yang sama, lalu nama). Libur nasional dan cuti bersama satu gaya; tidak ada yang terkunci. Baris dengan tanggal
 * tidak sah dilewati.
 */
export function susunEventLibur(daftar) {
  const hasil = [];
  for (const l of Array.isArray(daftar) ? daftar : []) {
    if (!l || !adalahYMD(l.tanggal)) continue;
    const judul = namaLiburAtauCadangan(l.nama);
    hasil.push({
      id: l.id != null ? `libur:${l.id}` : `libur:${l.tanggal}|${l.jenis}|${l.berlaku_naungan ?? ''}`,
      title: judul,
      start: keDate(l.tanggal),
      // Penutup eksklusif: react-big-calendar menghitung hari penuh dari awal sampai awal hari sesudah selesai.
      end: keDate(geserHari(l.tanggal, 1)),
      allDay: true,
      resource: {
        libur: l,
        judul,
        tanggal: l.tanggal,
        jenis: l.jenis,
        ...TAMPILAN_LIBUR,
        nama: namaChipLibur(l.jenis, judul, l.tanggal),
      },
    });
  }
  return hasil.sort((a, b) => (
    a.resource.tanggal.localeCompare(b.resource.tanggal)
    || Number(adalahCuti(a.resource.jenis)) - Number(adalahCuti(b.resource.jenis))
    || a.resource.judul.localeCompare(b.resource.judul)
  ));
}

/** Menyaring chip menurut nama (huruf besar kecil diabaikan). Kata kosong mengembalikan semuanya. */
export function saringEventLibur(daftar, kata) {
  const cari = String(kata ?? '').trim().toLowerCase();
  if (!cari) return daftar;
  return daftar.filter((e) => e.resource.judul.toLowerCase().includes(cari));
}

/** Entri `petaTahun` (susunTahun) dari chip libur: satu hari, selalu sifat libur. */
export const entriDariChip = (chip) => (Array.isArray(chip) ? chip : []).map((c) => ({
  mulai: c.resource.tanggal, selesai: c.resource.tanggal, sifat: 'LIBUR', ref: c,
}));

/**
 * Nama aksesibel satu hari di tampilan Tahun: "{hari, tanggal}, Libur nasional: {nama}" (cuti bersama memakai
 * "Cuti bersama"), beberapa libur dipisah titik koma; tanpa libur "..., tidak ada libur".
 */
export function namaHariLibur(ymd, chip) {
  const daftar = Array.isArray(chip) ? chip : [];
  if (daftar.length === 0) return `${formatTanggal(ymd)}, tidak ada libur`;
  return `${formatTanggal(ymd)}, ${daftar.map((c) => `${labelJenisChip(c.resource.jenis)}: ${c.resource.judul}`).join('; ')}`;
}

/** Butir daftar hari (dialog) dari chip libur; `ref` adalah chip-nya, untuk dibuka sesudah dipilih. */
export const butirHariLibur = (chip) => (Array.isArray(chip) ? chip : []).map((c) => ({
  kunci: c.id,
  judul: c.resource.judul,
  keterangan: labelJenisChip(c.resource.jenis),
  nama: c.resource.nama,
  ikon: c.resource.ikon,
  warna: c.resource.warna,
  ref: c,
}));

/** Peta tanggal ke chip pada tanggal itu. Dipakai untuk menolak klik pada sel yang sudah berisi libur. */
export function petaTanggalLibur(events) {
  const peta = {};
  for (const e of events) (peta[e.resource.tanggal] ||= []).push(e);
  return peta;
}

/**
 * Isian awal dialog Tambah dari pilihan sel. Satu libur hanya satu tanggal, jadi seretan beberapa tanggal tidak
 * membentuk rentang: yang dipakai tanggal awal seretan (yang paling awal), dan dialog menampilkannya jelas. Sel
 * yang sudah berisi libur tidak menerima Tambah (null), untuk klik maupun seretan yang berawal di sana.
 * @param tanggalSlot daftar Date yang disorot react-big-calendar
 * @param peta hasil `petaTanggalLibur`
 */
export function isianDariSlotLibur(tanggalSlot, peta) {
  const daftar = (Array.isArray(tanggalSlot) ? tanggalSlot : []).map(keYMD).filter(Boolean).sort();
  const awal = daftar[0];
  if (!awal || peta[awal]?.length > 0) return null;
  return { tanggal: awal };
}

/** Teks aksesibel tombol tanggal: tanggal kosong menawarkan Tambah, tanggal berisi hanya menyebut tanggalnya. */
export const namaSelTanggalLibur = (ymd, terisi = false) => (
  terisi ? `${formatTanggal(ymd)}. Sudah ada libur` : `Tambah libur pada ${formatTanggal(ymd)}`
);

/** Bulan yang ditampilkan sesudah simpan: bulan yang sama bila tanggalnya masuk kisi, selain itu bulan tanggalnya. */
export function bulanSesudahSimpan(bulan, tanggal) {
  if (!adalahYMD(tanggal)) return bulan;
  const { dari, sampai } = rentangKisi(bulan);
  return tanggal < dari || tanggal > sampai ? tanggal.slice(0, 7) : bulan;
}

/**
 * Bulan yang ditampilkan sesudah simpan di tampilan Tahun: tahun yang sama tetap di tempat; tanggal di tahun lain
 * (dalam `batas`, yang diterima server) memindahkan kisi ke bulan tanggalnya.
 */
export function bulanSesudahSimpanTahun(bulan, tanggal, batas) {
  if (!adalahYMD(tanggal)) return bulan;
  const tahun = Number(tanggal.slice(0, 4));
  if (tahun === Number(bulan.slice(0, 4)) || tahun < batas.min || tahun > batas.maks) return bulan;
  return tanggal.slice(0, 7);
}

/** Panah bulan nonaktif di luar `batasTahun()`: tahun lalu sampai dua tahun ke depan. */
export function batasPanahBulan(bulan, batas) {
  return {
    sebelumnyaNonaktif: Number(geserBulan(bulan, -1).slice(0, 4)) < batas.min,
    berikutnyaNonaktif: Number(geserBulan(bulan, 1).slice(0, 4)) > batas.maks,
  };
}

/** Panah tahun (tampilan Tabel) nonaktif di batas yang sama. */
export const batasPanahTahun = (tahun, batas) => ({
  sebelumnyaNonaktif: tahun <= batas.min,
  berikutnyaNonaktif: tahun >= batas.maks,
});

const POLA_BULAN = /^\d{4}-(0[1-9]|1[0-2])$/;

/**
 * Bulan awal halaman: bulan titipan halaman tempel massal (bulan tanggal yang disimpan) bila sah; selain itu tahun
 * titipan (bulan ini bila tahunnya sama), atau bulan ini.
 */
export function bulanAwal(hariIni, tahunTitipan, bulanTitipan) {
  if (typeof bulanTitipan === 'string' && POLA_BULAN.test(bulanTitipan)) return bulanTitipan;
  const bulanIni = hariIni.slice(0, 7);
  const tahun = Number(tahunTitipan);
  if (!Number.isInteger(tahun) || tahun <= 0 || tahun === Number(hariIni.slice(0, 4))) return bulanIni;
  return `${String(tahun).padStart(4, '0')}-01`;
}

/** Bulan sesudah pindah tahun di tampilan Tabel: bulan yang sama di tahun tujuan. */
export const pindahTahunBulan = (bulan, tahunTujuan) => `${String(tahunTujuan).padStart(4, '0')}-${bulan.slice(5, 7)}`;

/** Isian awal dialog: dari libur yang diubah, atau (libur baru) kosong dengan tanggal dari sel yang dipilih. */
export function isianAwalDialogLibur(libur, awal) {
  if (libur) return isianLibur(libur);
  return { ...isianLibur(null), tanggal: awal?.tanggal ?? '' };
}

/** Keterangan di bawah kisi. Libur mingguan sekolah tidak ada di data super admin, jadi tidak digambar dan tidak disebut. */
export const BUTIR_LEGENDA_LIBUR = Object.freeze([
  Object.freeze({ kunci: 'libur', ikon: TAMPILAN_LIBUR.ikon, warna: TAMPILAN_LIBUR.warna, teks: 'Libur nasional dan cuti bersama' }),
]);
