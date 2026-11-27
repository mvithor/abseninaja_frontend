/**
 * Logika murni penerbitan ulang tautan aktivasi wali (`POST /api/v1/admin-sekolah/wali-siswa/:id/tautan-aktivasi`).
 * Cermin dari `wali-siswa-controller.js`, `layanan-tautan-aktivasi-wali.js`, dan `batas-tautan-aktivasi-wali.js`
 * (komit backend 682ee2c). Tanpa impor React/MUI/axios agar dapat diuji langsung dengan `node --test`.
 *
 * Catatan keamanan: `link_aktivasi` adalah kredensial sementara (berlaku 24 jam). Tidak pernah dicatat
 * ke log, konsol, URL, penyimpanan peramban, Sentry, atau cache yang bertahan (`gcTime: 0`).
 */

import {
  OPSI_MUTASI_TANPA_JEDA,
  adalahEndpointBelumAda,
  klasifikasiHasilTidakPasti,
  teksServerAman,
} from '../../../utils/hasilTidakPasti.js';

const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const KODE_GALAT_TAUTAN_WALI = Object.freeze({
  AKUN_NONAKTIF: 'AKUN_NONAKTIF',
  SEKOLAH_WAJIB: 'SEKOLAH_WAJIB',
  WALI_SUDAH_AKTIVASI: 'WALI_SUDAH_AKTIVASI',
  WALI_LINTAS_SEKOLAH: 'WALI_LINTAS_SEKOLAH',
  AKUN_PUNYA_PROFIL_LAIN: 'AKUN_PUNYA_PROFIL_LAIN',
  SEDANG_DIPROSES: 'SEDANG_DIPROSES',
  TERLALU_BANYAK_PERMINTAAN: 'TERLALU_BANYAK_PERMINTAAN',
});

/**
 * Opsi mutasi penerbitan ulang tautan aktivasi wali:
 * - `networkMode: 'always'` & `retry: false` (tidak dijeda luring, tidak mengirim ulang otomatis);
 * - `gcTime: 0` agar respons berisi `link_aktivasi` tidak bertahan di cache mutasi TanStack;
 * - `onMutate` merekam nomor sesi untuk menolak jawaban milik sesi lama.
 */
export const OPSI_MUTASI_TAUTAN_WALI = Object.freeze({
  ...OPSI_MUTASI_TANPA_JEDA,
  gcTime: 0,
});

export const PESAN_TAUTAN_BELUM_TERSEDIA = (
  'Fitur penerbitan ulang tautan aktivasi wali belum tersedia di server yang sedang dipakai.'
);

export const PESAN_TAUTAN_TIDAK_PASTI = (
  'Hasil penerbitan tautan aktivasi belum dapat dipastikan karena koneksi terputus atau server tidak menjawab. '
  + 'Muat ulang daftar wali lebih dahulu; bila akun wali masih belum diaktivasi, tautan aman diterbitkan ulang '
  + 'karena tautan sebelumnya otomatis tidak berlaku lagi.'
);

export const PERINGATAN_TAUTAN_RAHASIA = (
  'Tautan ini bersifat rahasia, berlaku 24 jam, dan hanya tampil di sini. '
  + 'Salin sebelum menutup atau meninggalkan halaman ini; selama akun wali belum diaktivasi, '
  + 'tautan baru dapat diterbitkan ulang dari daftar wali (tautan lama otomatis tidak berlaku lagi).'
);

export const CATATAN_ULANG_TAUTAN_AMAN = (
  'Daftar wali sudah dimuat ulang. Bila akun wali masih belum diaktivasi, tautan aktivasi aman diterbitkan ulang '
  + 'karena tautan sebelumnya otomatis tidak berlaku lagi.'
);

const PESAN_BAWAAN_KODE = Object.freeze({
  [KODE_GALAT_TAUTAN_WALI.AKUN_NONAKTIF]: (
    'Akun wali sedang nonaktif atau semua murid tertaut sudah tidak aktif di sekolah, '
    + 'sehingga tautan aktivasi tidak dapat diterbitkan.'
  ),
  [KODE_GALAT_TAUTAN_WALI.SEKOLAH_WAJIB]: 'Akses ditolak. Jalur ini khusus admin sekolah.',
  [KODE_GALAT_TAUTAN_WALI.WALI_SUDAH_AKTIVASI]: 'Akun wali sudah diaktivasi.',
  [KODE_GALAT_TAUTAN_WALI.WALI_LINTAS_SEKOLAH]: 'Tautan aktivasi tidak tersedia untuk wali lintas sekolah.',
  [KODE_GALAT_TAUTAN_WALI.AKUN_PUNYA_PROFIL_LAIN]: 'Tautan aktivasi tidak tersedia untuk akun dengan profil lain.',
  [KODE_GALAT_TAUTAN_WALI.SEDANG_DIPROSES]: 'Data sedang diproses. Coba lagi sebentar lagi.',
  [KODE_GALAT_TAUTAN_WALI.TERLALU_BANYAK_PERMINTAAN]: 'Terlalu banyak permintaan. Coba lagi sebentar.',
});

const teksTerisi = (nilai) => (typeof nilai === 'string' && nilai.trim() !== '' ? nilai.trim() : null);

const gantiIstilahSiswa = (cocok) => {
  if (cocok === cocok.toUpperCase()) return 'MURID';
  if (cocok[0] === cocok[0].toUpperCase()) return 'Murid';
  return 'murid';
};

/**
 * Menyelaraskan pesan galat server agar memakai istilah layar ("murid", bukan "siswa"),
 * tanpa awalan "Forbidden:", dan tanpa kata ganti "Anda", sambil mempertahankan maknanya.
 */
export function selaraskanPesanGalatTautanWali(teks) {
  const bersih = teksTerisi(teks);
  if (!bersih) return null;

  return bersih
    .replace(/^forbidden\s*:\s*/i, 'Akses ditolak. ')
    .replace(/\bsiswa\b/gi, gantiIstilahSiswa)
    .replace(/\b(akun)\s+anda\b/gi, (_, kata) => `${kata} ini`)
    .replace(/\banda\b/gi, (_cocok, indeks, sumber) => {
      const sebelum = sumber.slice(0, indeks).trimEnd();
      const awalKalimat = sebelum === '' || /[.!?]$/.test(sebelum);
      return awalKalimat ? 'Akun ini' : 'akun ini';
    })
    .replace(/\s{2,}/g, ' ')
    .trim();
}

const adalahObjekBiasa = (nilai) => (
  nilai !== null
  && typeof nilai === 'object'
  && !Array.isArray(nilai)
  && !(nilai instanceof Error)
);

const bersihNama = (nilai) => {
  const teks = teksTerisi(nilai);
  return !teks || teks === '-' ? '' : teks;
};

/** Kunci hasil belum pasti per baris tautan wali (tidak memuat email atau tautan). */
export function kunciTerbitkanTautanWali(id) {
  const bersih = teksTerisi(id);
  return bersih ? `wali:tautan-aktivasi:${bersih.toLowerCase()}` : null;
}

/**
 * Kelayakan tombol "Terbitkan Ulang Tautan Aktivasi" pada daftar wali:
 * - harus memiliki ID tautan `wali_siswa` (UUID valid);
 * - status akun belum aktif (`status_akun === '❌'`);
 * - pada backend baru (`682ee2c`, memuat `punya_akun`): wajib `punya_akun === true`;
 * - pada backend lama (`origin/main`, tanpa `punya_akun`): memerlukan `nama_wali` terisi dan bukan `'-'`.
 */
export function bolehTerbitkanUlangTautanWali(baris) {
  if (!baris || typeof baris !== 'object') return false;
  const id = teksTerisi(baris.id);
  if (!id || !POLA_UUID.test(id)) return false;
  if (baris.status_akun !== '❌') return false;
  if (Object.hasOwn(baris, 'punya_akun')) {
    return baris.punya_akun === true;
  }
  return bersihNama(baris.nama_wali) !== '';
}

/** Mengekstrak sasaran dialog `{ id, namaWali, namaMurid }` dari baris daftar wali, atau `null` bila tidak layak. */
export function sasaranTerbitkanTautanWali(baris) {
  if (!bolehTerbitkanUlangTautanWali(baris)) return null;
  return {
    id: baris.id.trim(),
    namaWali: bersihNama(baris.nama_wali),
    namaMurid: bersihNama(baris.nama_siswa),
  };
}

/** Menyusun permintaan POST tanpa badan ke `/api/v1/admin-sekolah/wali-siswa/:id/tautan-aktivasi`. */
export function buatPermintaanTautanAktivasiWali(id) {
  const bersih = teksTerisi(id);
  if (!bersih || !POLA_UUID.test(bersih)) return null;
  return {
    url: `/api/v1/admin-sekolah/wali-siswa/${bersih}/tautan-aktivasi`,
  };
}

const ambilHeaderCaseInsensitive = (headers, nama) => {
  if (!headers || typeof headers !== 'object') return null;
  const target = nama.toLowerCase();
  if (typeof headers.get === 'function') {
    const val = headers.get(target) ?? headers.get(nama);
    if (val !== null && val !== undefined) return String(val);
  }
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === target && v !== null && v !== undefined) {
      return String(v);
    }
  }
  return null;
};

/**
 * Membaca header `Retry-After` (detik bulat atau tanggal HTTP) tanpa memotong jendela 60 detik backend.
 * Mengembalikan bilangan bulat detik >= 1 atau `null` bila tidak ada/tidak valid.
 */
export function bacaRetryAfterDetik(headers, sekarangMs = Date.now()) {
  const mentah = teksTerisi(ambilHeaderCaseInsensitive(headers, 'retry-after'));
  if (!mentah) return null;
  if (/^\d+$/.test(mentah)) {
    const detik = Number(mentah);
    return Number.isFinite(detik) ? Math.max(1, detik) : null;
  }
  const waktuTujuan = Date.parse(mentah);
  if (Number.isNaN(waktuTujuan)) return null;
  return Math.max(1, Math.ceil((waktuTujuan - sekarangMs) / 1000));
}

/** Memformat jumlah detik tunggu menjadi teks bahasa Indonesia yang ringkas. */
export function formatWaktuTunggu(detik) {
  if (typeof detik !== 'number' || !Number.isFinite(detik) || detik <= 0) return '';
  const bulat = Math.ceil(detik);
  const menit = Math.floor(bulat / 60);
  const sisa = bulat % 60;
  if (menit === 0) return `${sisa} detik`;
  if (sisa === 0) return `${menit} menit`;
  return `${menit} menit ${sisa} detik`;
}

/** Membaca respons sukses 200 dari `POST /api/v1/admin-sekolah/wali-siswa/:id/tautan-aktivasi`. */
export function bacaHasilTautanAktivasiWali(respons) {
  const body = adalahObjekBiasa(respons) ? respons : {};
  const data = adalahObjekBiasa(body.data) ? body.data : {};
  const pesan = teksTerisi(body.msg) ?? teksTerisi(body.message) ?? 'Tautan aktivasi wali berhasil dibuat.';
  const totalAnakAngka = Number(data.total_anak);
  const totalAnak = Number.isInteger(totalAnakAngka) && totalAnakAngka >= 0 ? totalAnakAngka : null;
  const userIdAngka = Number(data.user_id);
  const userId = Number.isInteger(userIdAngka) && userIdAngka > 0 ? userIdAngka : null;

  return {
    pesan,
    userId,
    email: teksTerisi(data.email),
    linkAktivasi: teksTerisi(data.link_aktivasi),
    totalAnak,
  };
}

/**
 * Mengklasifikasikan galat `POST /api/v1/admin-sekolah/wali-siswa/:id/tautan-aktivasi`:
 * - Putus jaringan & semua 5xx: hasil belum pasti (`PESAN_TAUTAN_TIDAK_PASTI`);
 * - 404 backend lama (`Endpoint not found`): layanan belum tersedia;
 * - Membaca baik `kode` (`SEDANG_DIPROSES`, `AKUN_NONAKTIF`) maupun `code` (`SEKOLAH_WAJIB`,
 *   `WALI_SUDAH_AKTIVASI`, `WALI_LINTAS_SEKOLAH`, `AKUN_PUNYA_PROFIL_LAIN`, `TERLALU_BANYAK_PERMINTAAN`);
 * - 429: membaca `Retry-After` dan menyusun pesan waktu tunggu tanpa kirim ulang otomatis.
 */
export function bacaGalatTautanAktivasiWali(galat, { sekarangMs = Date.now() } = {}) {
  const info = klasifikasiHasilTidakPasti(galat);
  const { status, data } = info;

  if (info.hasilTidakPasti) {
    return {
      status,
      kode: null,
      pesan: PESAN_TAUTAN_TIDAK_PASTI,
      hasilTidakPasti: true,
      layananBelumTersedia: false,
      retryAfterDetik: null,
      muatUlangDaftar: true,
    };
  }

  if (adalahEndpointBelumAda(galat)) {
    return {
      status: 404,
      kode: null,
      pesan: PESAN_TAUTAN_BELUM_TERSEDIA,
      hasilTidakPasti: false,
      layananBelumTersedia: true,
      retryAfterDetik: null,
      muatUlangDaftar: false,
    };
  }

  const kode = teksTerisi(data?.kode) ?? teksTerisi(data?.code);
  const pesanServer = selaraskanPesanGalatTautanWali(
    teksServerAman(data?.msg) ?? teksServerAman(data?.message),
  );

  if (status === 429 || kode === KODE_GALAT_TAUTAN_WALI.TERLALU_BANYAK_PERMINTAAN) {
    const retryAfterDetik = bacaRetryAfterDetik(galat?.response?.headers, sekarangMs);
    const teksWaktu = formatWaktuTunggu(retryAfterDetik);
    const pesan = teksWaktu
      ? `Terlalu banyak permintaan. Coba lagi dalam ${teksWaktu}.`
      : (pesanServer ?? PESAN_BAWAAN_KODE[KODE_GALAT_TAUTAN_WALI.TERLALU_BANYAK_PERMINTAAN]);
    return {
      status: status ?? 429,
      kode: kode ?? KODE_GALAT_TAUTAN_WALI.TERLALU_BANYAK_PERMINTAAN,
      pesan,
      hasilTidakPasti: false,
      layananBelumTersedia: false,
      retryAfterDetik,
      muatUlangDaftar: false,
    };
  }

  if (kode === KODE_GALAT_TAUTAN_WALI.AKUN_NONAKTIF) {
    // Pesan `periksaAkunDariDb` berbunyi "Hubungi admin sekolah" (untuk wali); di portal admin pakai teks admin.
    return {
      status: status ?? 403,
      kode,
      pesan: PESAN_BAWAAN_KODE[KODE_GALAT_TAUTAN_WALI.AKUN_NONAKTIF],
      hasilTidakPasti: false,
      layananBelumTersedia: false,
      retryAfterDetik: null,
      muatUlangDaftar: true,
    };
  }

  const pesanKode = (kode && Object.hasOwn(PESAN_BAWAAN_KODE, kode)) ? PESAN_BAWAAN_KODE[kode] : null;
  const pesanDefault = status === 404
    ? 'Wali murid tidak ditemukan.'
    : 'Terjadi kesalahan saat menerbitkan ulang tautan aktivasi.';

  const muatUlangDaftar = Boolean(
    status === 404
    || kode === KODE_GALAT_TAUTAN_WALI.WALI_SUDAH_AKTIVASI,
  );

  return {
    status,
    kode,
    pesan: pesanServer
      ?? pesanKode
      ?? selaraskanPesanGalatTautanWali(galat?.tanpaKirim ? teksTerisi(galat.message) : null)
      ?? pesanDefault,
    hasilTidakPasti: false,
    layananBelumTersedia: false,
    retryAfterDetik: null,
    muatUlangDaftar,
  };
}

/**
 * Penjaga anti-bocor untuk jawaban terlambat:
 * jawaban mutasi hanya boleh ditampilkan bila halaman masih terpasang, dialog masih terbuka,
 * sesi autentikasi belum berganti, ID permintaan cocok, dan sasaran baris masih sama.
 */
export function jawabanTautanMasihBerlaku({
  terpasang = false,
  terbuka = false,
  sesiKirim,
  sesiKini,
  idPermintaanKirim,
  idPermintaanAktif,
  targetIdKirim,
  targetIdAktif,
} = {}) {
  return Boolean(
    terpasang
    && terbuka
    && sesiKirim !== undefined
    && sesiKirim === sesiKini
    && idPermintaanKirim !== undefined
    && idPermintaanKirim === idPermintaanAktif
    && targetIdKirim
    && targetIdKirim === targetIdAktif,
  );
}
