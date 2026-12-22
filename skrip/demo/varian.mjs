// Varian tanggal/bulan dari permintaan yang sudah direkam, dan tautan berkas di dalam data. Murni.

import { normalisasiQuery } from './format.mjs';

export const HARI_INI = '2026-12-16';
export const BULAN = ['2026-12', '2026-11'];

export function geserHari(tanggal, n) {
  const t = new Date(`${tanggal}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

/** 16 Des dan 7 hari sebelumnya, ditambah tanggal dari daftar cerita. */
export function daftarTanggal(tambahan = []) {
  const dasar = Array.from({ length: 8 }, (_, i) => geserHari(HARI_INI, -i));
  return [...new Set([...dasar, ...tambahan.filter((t) => /^\d{4}-\d{2}-\d{2}$/.test(t))])];
}

const AWAL = /^(dari|mulai|awal|start|from)|(_(dari|mulai|awal|start|from)|Mulai|Awal|Start|Dari)$/;
const AKHIR = /^(sampai|akhir|selesai|end|hingga|to)($|_|[A-Z])|(_(sampai|akhir|selesai|end|to)|Sampai|Akhir|End)$/;
const TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

// Aplikasi tidak mengirim tanggal sesudah hari demo, jadi varian tidak pernah berujung di masa depan.
export function pasanganRentang(tanggal) {
  return [
    ...tanggal.map((t) => [t, t]),
    [geserHari(HARI_INI, -7), HARI_INI],
    ['2026-12-01', HARI_INI],
    ['2026-11-01', '2026-11-30'],
  ].filter(([, akhir]) => akhir <= HARI_INI);
}

/**
 * Jawaban gagal yang berasal dari alamat buatan perekam, bukan dari layar: tanggal selain hari demo, atau bentuk yang
 * dikirim aplikasi karena cacat yang sudah diperbaiki (rincian murid per kelas dengan `tingkat_id`).
 */
export function varianGagal({ jalur, query, status }) {
  if (status < 400) return false;
  const params = new URLSearchParams(query);
  // Izin satu anak diminta di bawah anak lain.
  if (status === 404 && /\/wali\/anak\/[^/]+\/perizinan\/[^/]+$/.test(jalur)) return true;
  if (/\/kehadiran-semester$/.test(jalur) && params.has('kelas_id') && params.has('tingkat_id')) return true;
  return [...params.values()].some((n) => TANGGAL.test(n) && n !== HARI_INI);
}

/** URL lain dari satu GET: tanggal, rentang, atau bulan diganti. URL asli tidak disertakan. */
export function buatVarian(url, { tanggal = daftarTanggal(), bulan = BULAN } = {}) {
  const asli = new URL(url);
  const hasil = new Map();
  const bakukan = (u) => `${u.origin}${u.pathname}?${normalisasiQuery(u.search)}`;
  const tambah = (ubah) => {
    const u = new URL(asli);
    ubah(u);
    hasil.set(bakukan(u), u.toString());
  };
  tanggal = tanggal.filter((t) => t <= HARI_INI);
  const param = [...asli.searchParams];
  const bertanggal = param.filter(([, v]) => TANGGAL.test(v)).map(([k]) => k);
  const awal = bertanggal.find((k) => AWAL.test(k));
  const akhir = bertanggal.find((k) => k !== awal && AKHIR.test(k));
  if (awal && akhir) {
    for (const [a, b] of pasanganRentang(tanggal)) {
      tambah((u) => { u.searchParams.set(awal, a); u.searchParams.set(akhir, b); });
    }
  } else if (bertanggal.length) {
    for (const t of tanggal) tambah((u) => bertanggal.forEach((k) => u.searchParams.set(k, t)));
  }
  for (const [kunci, nilai] of param) {
    if (/^\d{4}-\d{2}$/.test(nilai)) {
      for (const b of bulan) tambah((u) => u.searchParams.set(kunci, b));
    } else if (/^(bulan|month)$/i.test(kunci) && /^(0?[1-9]|1[0-2])$/.test(nilai)) {
      for (const b of bulan) tambah((u) => u.searchParams.set(kunci, String(Number(b.slice(5)))));
    }
  }
  if (/\/\d{4}-\d{2}-\d{2}(?=\/|$)/.test(asli.pathname)) {
    for (const t of tanggal) tambah((u) => { u.pathname = u.pathname.replace(/\d{4}-\d{2}-\d{2}(?=\/|$)/, t); });
  }
  hasil.delete(bakukan(asli));
  return [...hasil.values()];
}

/**
 * Tautan berkas di dalam jawaban JSON (`berkas.unduh`, `foto_url`, `url_profil`, `logo_url`, `logo.url`, dst.).
 * `api` = jalur /api/v1 yang perlu diambil dengan token; `luar` = URL http(s) lengkap.
 */
export function tautanBerkas(data) {
  const api = new Set();
  const luar = new Set();
  const telusuri = (nilai, kunci) => {
    if (typeof nilai === 'string') {
      if (!/unduh|url|foto|logo|berkas|lampiran|file/i.test(kunci)) return;
      // URL penuh ke server perekam tetap rute API: harus diambil dengan token.
      const perekam = /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\]):5135(\/api\/v1\/[^\s]+)$/.exec(nilai)?.[1];
      if (perekam) api.add(perekam);
      else if (/^https?:\/\/[^\s]+$/.test(nilai)) luar.add(nilai);
      else if (nilai.startsWith('/api/v1/')) api.add(nilai);
      else if (/^\/?(admin-sekolah|guru|waka-kurikulum|guru-bk|kepala-sekolah)\/[^\s]*(berkas|file|unduh|download)/.test(nilai)) {
        api.add(`/api/v1/${nilai.replace(/^\//, '')}`);
      }
      return;
    }
    if (Array.isArray(nilai)) nilai.forEach((v) => telusuri(v, kunci));
    else if (nilai && typeof nilai === 'object') {
      // `logo: { url }` dan `berkas: { unduh }`: kunci induk ikut menentukan.
      Object.entries(nilai).forEach(([k, v]) => telusuri(v, k));
    }
  };
  telusuri(data, '');
  return { api: [...api], luar: [...luar] };
}

/** Rute berkas tetap per portal yang tidak bergantung pada pilihan di layar (brief backend, "Rute berkas"). */
export const BERKAS_TETAP = {
  'admin-sekolah': [
    '/api/v1/admin-sekolah/import/template/siswa',
    '/api/v1/admin-sekolah/import/template/wali-siswa',
    '/api/v1/admin-sekolah/import/template/pegawai',
    '/api/v1/admin-sekolah/alumni/template',
  ],
};
