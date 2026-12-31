// Konfigurasi bersama portal Guru BK: dimensi pemetaan siswa dan lingkup data.
// Kategori tiap dimensi (label, jumlah, flag perhatian) dikirim server lewat /pemetaan/ringkasan,
// jadi FE hanya menyimpan metadata tampilan (label & ikon) per kode dimensi.
// Kontrak: docunentation/dashboard bk/PRD-Frontend-Dashboard-BK.md.

import { IconBallFootball, IconCoin, IconHeartbeat, IconMapPin, IconMotorbike } from '@tabler/icons-react';

export const BK_API = '/api/v1/guru-bk';

export const DIMENSI = [
  { kode: 'ekonomi', label: 'Ekonomi', icon: IconCoin, keterangan: 'Penghasilan orang tua per bulan & bantuan sosial' },
  { kode: 'geografis', label: 'Geografis', icon: IconMapPin, keterangan: 'Jarak tempat tinggal ke sekolah' },
  { kode: 'kesehatan', label: 'Kesehatan', icon: IconHeartbeat, keterangan: 'Kondisi kesehatan yang perlu diketahui sekolah' },
  { kode: 'kendaraan', label: 'Kendaraan', icon: IconMotorbike, keterangan: 'Moda transportasi ke sekolah' },
  { kode: 'ekskul', label: 'Ekstrakurikuler', icon: IconBallFootball, keterangan: 'Keikutsertaan ekstrakurikuler' },
];

export const dimensiMeta = (kode) => DIMENSI.find((d) => d.kode === kode);

/** Koordinator boleh melihat semua kelas; anggota selalu "saya" (server memaksa). */
export const LINGKUP = Object.freeze({ SAYA: 'saya', SEMUA: 'semua' });

/** Siswa dengan >= 2 faktor perhatian diprioritaskan untuk pendampingan. */
export const AMBANG_PRIORITAS = 2;

/** Kategori dimensi yang datanya belum diisi (server: `belum_diisi`); tidak pernah menjadi faktor perhatian. */
export const BELUM_DIISI = 'belum_diisi';
export const isBelumDiisi = (dimensi) => dimensi?.kategori === BELUM_DIISI;

/** Data siswa bisa belum lengkap: `jenis_kelamin` dan `nis` boleh null. */
export const labelJenisKelamin = (jk) => (jk === 'L' ? 'Laki-laki' : jk === 'P' ? 'Perempuan' : '-');
export const teksNis = (nis) => `NISN ${nis || '-'}`;

// ─── Warna grafik distribusi ──────────────────────────────────────────────────
// Aturan: hangat (oranye/merah) = kategori yang perlu perhatian; dingin = normal. Kategori berurutan
// (penghasilan, jarak, jumlah ekskul) membentuk gradasi terang→gelap. Semua warna ≥ 3:1 terhadap putih
// (batas elemen grafik); varian mode gelap dicampur putih 28% dan ≥ 3:1 terhadap latar kartu gelap.
// Warna tidak pernah satu-satunya penanda: kategori perhatian tetap diberi label ⚠.

/** Warna identitas tiap dimensi (kotak ikon & penanda pemilih dimensi). */
export const AKSEN_DIMENSI = {
  ekonomi: '#5E5CE6',
  geografis: '#1C7ED6',
  kesehatan: '#2F9E44',
  kendaraan: '#7048E8',
  ekskul: '#1098AD',
};

const WARNA_KATEGORI = {
  ekonomi: { lt1: '#D9480F', '1_3': '#8683EE', '3_5': '#6563E8', gt5: '#4240B8' },
  geografis: { dekat: '#1864AB', sedang: '#2F8FE3', jauh: '#D9480F' },
  kesehatan: { sehat: '#2F9E44', perlu_perhatian: '#DC7000', khusus: '#C2255C' },
  kendaraan: {
    jalan_kaki: '#2F9E44',
    sepeda: '#5F9A0C',
    motor_sim: '#1C7ED6',
    motor_tanpa_sim: '#D9480F',
    diantar: '#7048E8',
    angkutan_umum: '#1098AD',
    ojek: '#495DC0',
  },
  ekskul: { tidak_ikut: '#D9480F', satu: '#4C6EF5', dua_plus: '#3B4FB8' },
};
const WARNA_BELUM_DIISI = '#7B889C';
const WARNA_CADANGAN = '#5A6A85';

/** Campur warna hex dengan putih (0–1). */
export const campurPutih = (hex, k) => {
  const n = hex.replace('#', '');
  const c = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16));
  return `#${c.map((x) => Math.round(x + (255 - x) * k).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
};

/** Warna satu kategori pada satu dimensi, untuk mode 'light' atau 'dark'. */
export const warnaKategori = (dimensi, kode, mode = 'light') => {
  const dasar = kode === 'belum_diisi' ? WARNA_BELUM_DIISI : WARNA_KATEGORI[dimensi]?.[kode] || WARNA_CADANGAN;
  return mode === 'dark' ? campurPutih(dasar, 0.28) : dasar;
};
