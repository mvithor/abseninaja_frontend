// Fungsi murni tampilan Tahun (12 kartu bulan) Agenda Akademik dan Libur Nasional: rentang setahun, susunan 12 bulan,
// penanda per tanggal, warna sifat paling berat, hitungan per bulan, dan nama aksesibel hari. Tanpa React dan tanpa
// axios. Dipakai bersama admin sekolah (agenda) dan super admin (libur); tanggal data selalu 'YYYY-MM-DD'.
// Pembentukan batang dan penanda sel tetap milik `susunKalender.js` dan dipakai ulang oleh halaman.

import {
  NAMA_BULAN, adalahYMD, formatRentang, formatTanggal, geserHari, selisihHari,
} from '../../../agenda-akademik/aturanAgenda.js';
import { JUDUL_AGENDA_CADANGAN, hariPekan, tampilanSifat } from './susunKalender.js';

export { JUDUL_AGENDA_CADANGAN };

/** Batas rentang yang diterima server untuk satu panggilan. Setahun (365 atau 366 hari) selalu di bawahnya. */
export const HARI_RENTANG_MAKS = 400;

/** Singkatan hari pada kepala kartu, Senin sebagai awal pekan (sama dengan tampilan Bulan). */
export const HARI_SINGKAT = Object.freeze(['Sn', 'Sl', 'Rb', 'Km', 'Jm', 'Sb', 'Mg']);

/** Dari yang paling berat: libur, masuk tanpa pelajaran, masuk dengan pelajaran, pulang cepat. */
export const URUTAN_SIFAT = Object.freeze(['LIBUR', 'MASUK_NON_KBM', 'MASUK_KBM', 'PULANG_CEPAT']);

const dua = (n) => String(n).padStart(2, '0');
const empat = (tahun) => String(tahun).padStart(4, '0');

/** Sifat tak dikenal diperlakukan seperti pulang cepat, sama dengan `tampilanSifat` (warna dan ikon). */
const sifatDikenal = (sifat) => (URUTAN_SIFAT.includes(sifat) ? sifat : 'PULANG_CEPAT');

/** 1 Januari sampai 31 Desember. Satu panggilan per jenis data, tidak per bulan atau per hari. */
export const rentangTahun = (tahun) => ({ dari: `${empat(tahun)}-01-01`, sampai: `${empat(tahun)}-12-31` });

/** Jumlah hari rentang (365 atau 366), untuk pemeriksaan batas server. */
export const jumlahHariRentang = ({ dari, sampai }) => selisihHari(dari, sampai) + 1;

/**
 * Dua belas bulan satu tahun. `awal` adalah kolom hari pertama (0 untuk Senin sampai 6 untuk Minggu); hari di luar
 * bulan tidak digambar sehingga tidak ada isian di depan atau di belakang.
 */
export function kisiTahun(tahun) {
  return NAMA_BULAN.map((nama, i) => {
    const bulan = `${empat(tahun)}-${dua(i + 1)}`;
    const jumlah = new Date(Date.UTC(tahun, i + 1, 0)).getUTCDate();
    return {
      bulan,
      nama,
      awal: hariPekan(`${bulan}-01`),
      hari: Array.from({ length: jumlah }, (_, k) => `${bulan}-${dua(k + 1)}`),
    };
  });
}

/** Sifat paling berat dari beberapa sifat (urutan `URUTAN_SIFAT`); tanpa sifat menghasilkan null. */
export function sifatTerberat(daftar) {
  const adaSifat = (Array.isArray(daftar) ? daftar : []).map(sifatDikenal);
  return URUTAN_SIFAT.find((s) => adaSifat.includes(s)) ?? null;
}

/** Nama warna palet (`error`, `success`, `warning`, `info`) untuk satu sifat. */
export const warnaSifat = (sifat) => tampilanSifat(sifat).warna;

/**
 * Penanda per tanggal dan jumlah per bulan untuk satu tahun.
 * @param entri daftar `{ mulai, selesai, sifat, ref }`; `ref` dikembalikan apa adanya pada tiap hari yang disentuh
 * @returns `hari`: tanggal -> `{ entri: [ref], sifat }` (sifat terberat hari itu), hanya untuk hari berisi;
 *   `jumlahBulan`: 'YYYY-MM' -> jumlah entri yang menyentuh bulan itu. Entri lintas bulan dihitung SEKALI di tiap
 *   bulan yang disentuh (bukan per hari), dan hanya bagian dalam tahun itu yang dihitung.
 */
export function petaTahun(entri, tahun) {
  const { dari, sampai } = rentangTahun(tahun);
  const sifatHari = {};
  const hari = {};
  const jumlahBulan = {};
  for (const e of Array.isArray(entri) ? entri : []) {
    if (!e || !adalahYMD(e.mulai) || !adalahYMD(e.selesai)) continue;
    const awal = e.mulai < dari ? dari : e.mulai;
    const akhir = e.selesai > sampai ? sampai : e.selesai;
    if (awal > akhir) continue;
    for (let b = Number(awal.slice(5, 7)); b <= Number(akhir.slice(5, 7)); b += 1) {
      const kunci = `${empat(tahun)}-${dua(b)}`;
      jumlahBulan[kunci] = (jumlahBulan[kunci] ?? 0) + 1;
    }
    for (let ymd = awal; ymd <= akhir; ymd = geserHari(ymd, 1)) {
      (hari[ymd] ||= { entri: [], sifat: null }).entri.push(e.ref);
      (sifatHari[ymd] ||= []).push(e.sifat);
    }
  }
  for (const ymd of Object.keys(hari)) hari[ymd].sifat = sifatTerberat(sifatHari[ymd]);
  return { hari, jumlahBulan };
}

/** Entri `petaTahun` dari batang kalender admin sekolah (`susunBatang`, sudah disaring pencarian bila ada). */
export const entriDariBatang = (batang) => (Array.isArray(batang) ? batang : []).map((b) => ({
  mulai: b.resource.mulai, selesai: b.resource.selesai, sifat: b.resource.sifat, ref: b,
}));

/**
 * Nama aksesibel satu hari: "{hari, tanggal}, {n agenda}" atau "..., tidak ada agenda". Penanda yang hanya dibawa
 * warna atau ikon (libur mingguan, di luar semester, pola belum lengkap) disebut sesudahnya.
 * @param sel penanda sel dari `petaSel` (susunKalender)
 */
export function namaHariTahun(ymd, jumlah, sel = {}, satuan = 'agenda') {
  const dasar = `${formatTanggal(ymd)}, ${jumlah > 0 ? `${jumlah} ${satuan}` : `tidak ada ${satuan}`}`;
  const tambahan = [
    sel?.libur ? 'Libur mingguan' : null,
    sel?.luarSemester ? 'Di luar semester' : null,
    sel?.polaBermasalah ? 'Pola belum lengkap' : null,
    sel?.khusus ? 'Ada agenda khusus tingkat atau kelas' : null,
  ].filter(Boolean);
  return tambahan.length > 0 ? `${dasar}. ${tambahan.join('. ')}` : dasar;
}

/**
 * Butir daftar hari (dialog) dari batang kalender. `ref` adalah batangnya, untuk dibuka sesudah dipilih. Judul kosong
 * dari server sudah diganti nama cadangan oleh `susunBatang`, jadi `judul` dan `nama` aksesibel selalu terisi.
 */
export const butirHariAgenda = (batang) => (Array.isArray(batang) ? batang : []).map((b) => ({
  kunci: b.id,
  judul: b.resource.judul,
  keterangan: `${formatRentang(b.resource.mulai, b.resource.selesai)}${b.resource.jam ? `, ${b.resource.jam}` : ''}${
    b.resource.terkunci ? ', terkunci' : ''}${b.resource.lencana ? `, untuk ${b.resource.lencana.pendek}` : ''}`,
  nama: b.resource.nama,
  ikon: b.resource.ikon,
  warna: b.resource.warna,
  ref: b,
}));
