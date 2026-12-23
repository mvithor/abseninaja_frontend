// Aturan murni pengaturan presensi pegawai (admin sekolah): titik sekolah, radius, dan jam kerja. Tanpa React dan
// axios. Kontrak: operasional.MD backend bagian 38.4. Jam disimpan server sebagai 'HH:mm:ss' lokal sekolah; layar
// memakai 'HH:mm'.

import { adalahYMD } from '../agenda-akademik/aturanAgenda.js';
import { BATAS_AKURASI_BURUK_M, adalahHM, jamRencana } from './aturanPresensi.js';

export const RADIUS = Object.freeze({ min: 50, maks: 1000, bawaan: 150 });
export const TOLERANSI = Object.freeze({ min: 0, maks: 1439, bawaan: 15 });
export const HARI_KERJA_BAWAAN = Object.freeze([1, 2, 3, 4, 5]);

/** Pilihan hari (ISO 1..7), Senin sampai Minggu. */
export const PILIHAN_HARI = Object.freeze([
  { nilai: 1, label: 'Senin', singkat: 'Sen' },
  { nilai: 2, label: 'Selasa', singkat: 'Sel' },
  { nilai: 3, label: 'Rabu', singkat: 'Rab' },
  { nilai: 4, label: 'Kamis', singkat: 'Kam' },
  { nilai: 5, label: 'Jumat', singkat: 'Jum' },
  { nilai: 6, label: 'Sabtu', singkat: 'Sab' },
  { nilai: 7, label: 'Minggu', singkat: 'Min' },
]);

export const teksHariKerja = (hari) => {
  const urut = [...new Set(Array.isArray(hari) ? hari : [])].sort((a, b) => a - b);
  return urut.map((h) => PILIHAN_HARI.find((p) => p.nilai === h)?.label).filter(Boolean).join(', ') || '-';
};

// ---------------------------------------------------------------------------------------------
// Titik dan radius
// ---------------------------------------------------------------------------------------------

/** Isian teks titik dan radius dari jawaban GET /pengaturan. */
export const isianTitik = (data) => ({
  lintang: data?.lintang === null || data?.lintang === undefined ? '' : String(data.lintang),
  bujur: data?.bujur === null || data?.bujur === undefined ? '' : String(data.bujur),
  radius: data?.radius_m === null || data?.radius_m === undefined ? String(RADIUS.bawaan) : String(data.radius_m),
});

const bacaAngka = (teks) => {
  const bersih = String(teks ?? '').trim().replace(',', '.');
  if (bersih === '' || !/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(bersih)) return null;
  const angka = Number(bersih);
  return Number.isFinite(angka) ? angka : null;
};

/**
 * Titik: lintang dan bujur keduanya terisi atau keduanya kosong (keduanya dikirim `null`). Radius integer 50..1000.
 * @returns {{ galat: object, badan: object|null }}
 */
export function validasiTitik({ lintang, bujur, radius }) {
  const galat = {};
  const kosongLintang = String(lintang ?? '').trim() === '';
  const kosongBujur = String(bujur ?? '').trim() === '';
  let lat = null;
  let lng = null;
  if (kosongLintang !== kosongBujur) {
    if (kosongLintang) galat.lintang = 'Lintang wajib diisi bila bujur diisi.';
    else galat.bujur = 'Bujur wajib diisi bila lintang diisi.';
  } else if (!kosongLintang) {
    lat = bacaAngka(lintang);
    lng = bacaAngka(bujur);
    if (lat === null || lat < -90 || lat > 90) galat.lintang = 'Lintang harus angka antara -90 dan 90.';
    if (lng === null || lng < -180 || lng > 180) galat.bujur = 'Bujur harus angka antara -180 dan 180.';
  }
  const teksRadius = String(radius ?? '').trim();
  const angkaRadius = /^\d+$/.test(teksRadius) ? Number(teksRadius) : null;
  if (angkaRadius === null || angkaRadius < RADIUS.min || angkaRadius > RADIUS.maks) {
    galat.radius = `Radius harus bilangan bulat ${RADIUS.min} sampai ${RADIUS.maks} meter.`;
  }
  if (Object.keys(galat).length > 0) return { galat, badan: null };
  return { galat, badan: { lintang: lat, bujur: lng, radius_m: angkaRadius } };
}

/** Peringatan akurasi hasil "Gunakan lokasi saya sekarang"; null bila baik. */
export function peringatanAkurasi(akurasi) {
  if (!Number.isFinite(akurasi)) return null;
  return akurasi > BATAS_AKURASI_BURUK_M
    ? `Akurasi lokasi sekitar ${Math.round(akurasi)} meter, kurang baik. Pindah ke tempat terbuka lalu coba lagi.`
    : null;
}

export const teksAkurasi = (akurasi) => (
  Number.isFinite(akurasi) ? `Akurasi sekitar ${Math.round(akurasi)} meter.` : null
);

/** Tautan teks ke peta publik (hanya tautan biasa; tanpa peta tertanam). Null bila titik belum lengkap. */
export function tautanPeta(lintang, bujur) {
  const lat = bacaAngka(lintang);
  const lng = bacaAngka(bujur);
  if (lat === null || lng === null || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=18/${lat}/${lng}`;
}

// ---------------------------------------------------------------------------------------------
// Jam kerja
// ---------------------------------------------------------------------------------------------

export const JENIS_JAM = Object.freeze({ BAWAAN: 'BAWAAN', PERIODE: 'PERIODE' });

/** Isian awal jam kerja bawaan sekolah. */
export const isianJamBawaan = () => ({
  jam_masuk: '07:00',
  jam_pulang: '15:00',
  toleransi_menit: String(TOLERANSI.bawaan),
  hari_kerja: [...HARI_KERJA_BAWAAN],
});

/** Objek jam dari server (jam 'HH:mm:ss', dua batas tanggal) menjadi isian layar. */
export function isianJam(objek) {
  return {
    jam_masuk: jamRencana(objek?.jam_masuk) ?? '',
    jam_pulang: jamRencana(objek?.jam_pulang) ?? '',
    toleransi_menit: Number.isFinite(objek?.toleransi_menit) ? String(objek.toleransi_menit) : String(TOLERANSI.bawaan),
    hari_kerja: Array.isArray(objek?.hari_kerja) ? [...objek.hari_kerja].sort((a, b) => a - b) : [...HARI_KERJA_BAWAAN],
    berlaku_mulai: objek?.berlaku_mulai ?? '',
    berlaku_sampai: objek?.berlaku_sampai ?? '',
  };
}

export const adalahJamBawaan = (objek) => !objek?.berlaku_mulai && !objek?.berlaku_sampai;

/**
 * Memeriksa isian jam dan membentuk objek jam. `periode` benar untuk periode khusus (kedua batas tanggal wajib); salah
 * untuk jam bawaan (kedua batas dikirim `null` pada /jam-kerja). `denganBatas` salah dipakai PUT /pengaturan, yang
 * hanya menerima jam, toleransi, dan hari.
 * @returns {{ galat: object, badan: object|null }}
 */
export function validasiJam(isian, { periode = false, denganBatas = true } = {}) {
  const galat = {};
  if (!adalahHM(isian?.jam_masuk)) galat.jam_masuk = 'Jam masuk wajib diisi.';
  if (!adalahHM(isian?.jam_pulang)) galat.jam_pulang = 'Jam pulang wajib diisi.';
  if (!galat.jam_masuk && !galat.jam_pulang && isian.jam_masuk >= isian.jam_pulang) {
    galat.jam_pulang = 'Jam pulang harus sesudah jam masuk.';
  }
  const teksToleransi = String(isian?.toleransi_menit ?? '').trim();
  const toleransi = /^\d+$/.test(teksToleransi) ? Number(teksToleransi) : null;
  if (toleransi === null || toleransi < TOLERANSI.min || toleransi > TOLERANSI.maks) {
    galat.toleransi_menit = `Toleransi harus bilangan bulat ${TOLERANSI.min} sampai ${TOLERANSI.maks} menit.`;
  }
  const hari = [...new Set(Array.isArray(isian?.hari_kerja) ? isian.hari_kerja : [])]
    .filter((h) => Number.isInteger(h) && h >= 1 && h <= 7)
    .sort((a, b) => a - b);
  if (hari.length === 0) galat.hari_kerja = 'Pilih paling sedikit satu hari kerja.';

  let mulai = null;
  let sampai = null;
  if (denganBatas && periode) {
    if (!adalahYMD(isian?.berlaku_mulai)) galat.berlaku_mulai = 'Tanggal mulai wajib diisi.';
    if (!adalahYMD(isian?.berlaku_sampai)) galat.berlaku_sampai = 'Tanggal selesai wajib diisi.';
    if (!galat.berlaku_mulai && !galat.berlaku_sampai) {
      if (isian.berlaku_mulai > isian.berlaku_sampai) galat.berlaku_sampai = 'Tanggal selesai tidak boleh sebelum tanggal mulai.';
      else { mulai = isian.berlaku_mulai; sampai = isian.berlaku_sampai; }
    }
  }
  if (Object.keys(galat).length > 0) return { galat, badan: null };
  const badan = {
    jam_masuk: isian.jam_masuk, jam_pulang: isian.jam_pulang, toleransi_menit: toleransi, hari_kerja: hari,
  };
  if (denganBatas) { badan.berlaku_mulai = mulai; badan.berlaku_sampai = sampai; }
  return { galat, badan };
}

/** Dua isian jam sama bila isi yang akan dikirim sama (urutan hari tidak berpengaruh). */
export const jamSama = (a, b) => (
  a?.jam_masuk === b?.jam_masuk
  && a?.jam_pulang === b?.jam_pulang
  && String(a?.toleransi_menit ?? '').trim() === String(b?.toleransi_menit ?? '').trim()
  && [...(a?.hari_kerja ?? [])].sort().join(',') === [...(b?.hari_kerja ?? [])].sort().join(',')
);

/**
 * Badan PUT /pengaturan. `jam_kerja` hanya ikut bila isian jam berubah dari yang dimuat: tanpa itu server
 * mempertahankan objek jam yang ada. Bila sekolah belum punya jam bawaan (`jamAwal` null), `jam_kerja` hanya ikut bila
 * pengurus memilih mengaturnya (`aturJam`). `toleransi_menit` tidak pernah di tingkat teratas (ditolak server).
 */
export function susunBadanPengaturan({ titik, jam, jamAwal, aturJam = false }) {
  const hasilTitik = validasiTitik(titik);
  const galat = { ...hasilTitik.galat };
  let badanJam = null;
  const kirimJam = jamAwal ? !jamSama(jam, jamAwal) : Boolean(aturJam);
  if (kirimJam) {
    const hasilJam = validasiJam(jam, { denganBatas: false });
    Object.assign(galat, Object.fromEntries(Object.entries(hasilJam.galat).map(([k, v]) => [`jam_${k}`, v])));
    badanJam = hasilJam.badan;
  }
  if (Object.keys(galat).length > 0) return { galat, badan: null };
  const badan = { ...hasilTitik.badan };
  if (kirimJam) badan.jam_kerja = badanJam;
  return { galat, badan };
}
