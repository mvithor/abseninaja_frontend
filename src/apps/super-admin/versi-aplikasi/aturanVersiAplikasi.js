// Aturan isian versi aplikasi mobile (fungsi murni), cerminan backend komit 9e1f95e:
// `src/utils/versi-aplikasi.js`. Kontraknya masih draf: pola, batas, dan teks aturan hanya diubah di berkas ini.

export const DAFTAR_PLATFORM = Object.freeze(['android', 'ios']);
export const LABEL_PLATFORM = Object.freeze({ android: 'Android', ios: 'iOS' });
export const NAMA_TOKO = Object.freeze({ android: 'Google Play', ios: 'App Store' });
/** Keadaan toko yang harus tercapai sebelum minimum dinaikkan (operasional.MD bagian 24, "Urutan aman peluncuran"). */
export const SYARAT_TOKO = Object.freeze({
  android: 'peluncuran bertahap (staged rollout) sudah 100%',
  ios: 'status rilis sudah Ready for Distribution',
});

export const MAKS_KODE_BUILD = 100000000;
export const PANJANG_MAKS_VERSI = 32;
export const PANJANG_MAKS_URL = 500;
export const PANJANG_MAKS_PESAN = 300;

export const URL_UNDUH_ANDROID = 'https://play.google.com/store/apps/details?id=com.mobile_abseninaja';
export const CONTOH_URL_UNDUH_IOS = 'https://apps.apple.com/id/app/nama-aplikasi/id123456789';

const POLA_URL_UNDUH = Object.freeze({
  android: /^https:\/\/play\.google\.com\/store\/apps\/details\?id=com\.mobile_abseninaja$/,
  ios: /^https:\/\/apps\.apple\.com\/[a-z]{2}\/app\/[a-z0-9-]+\/id[0-9]{1,15}$/,
});
const POLA_VERSI = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z]+(?:\.[0-9A-Za-z]+)*)?$/;
// Angka desimal biasa saja: tanpa spasi, tanda, koma, titik, eksponen, atau nol di depan.
const POLA_KODE_BUILD = /^[1-9][0-9]*$/;
// Bentuk `diubah_pada` yang dikirim server (ISO UTC dengan milidetik); server hanya menerima kembali bentuk ini.
const POLA_WAKTU_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const POLA_KONTROL = /[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u;
const POLA_ENTITAS_HTML = /&(?:#\d+|#x[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]{1,31});/;
const POLA_TAUTAN_MARKDOWN = /\[[^\]]*\]\s*\(/;
const POLA_SKEMA_BERBAHAYA = /(?:javascript|vbscript)\s*:|data\s*:(?:\s*[,;]|\s*[a-z]+\/[a-z0-9.+-]+)/i;

export const BIDANG_ISIAN = Object.freeze([
  'versi_terbaru', 'kode_build_terbaru', 'kode_build_minimum', 'url_unduh', 'pesan',
]);
export const LABEL_BIDANG = Object.freeze({
  versi_terbaru: 'Versi Terbaru',
  kode_build_terbaru: 'Kode Build Terbaru',
  kode_build_minimum: 'Kode Build Minimum',
  url_unduh: 'Alamat Unduh',
  pesan: 'Pesan Pembaruan',
});
const BIDANG_TERSIMPAN = Object.freeze([...BIDANG_ISIAN, 'diubah_oleh', 'diubah_pada']);

const adalahObjek = (nilai) => nilai !== null && typeof nilai === 'object' && !Array.isArray(nilai);
const teksAtauNull = (nilai) => nilai === null || typeof nilai === 'string';

/** Platform belum pernah disimpan: server mengirim null pada semua bidang selain `platform`. */
export const adalahBelumDiatur = (tersimpan) => tersimpan.kode_build_minimum === null;

const adalahKodeBuild = (nilai) => Number.isInteger(nilai) && nilai >= 1 && nilai <= MAKS_KODE_BUILD;

/**
 * Bentuk satu platform pada jawaban server. Belum diatur: bidang inti dan `diubah_pada` seluruhnya null. Terisi:
 * seluruhnya sah, termasuk penanda `diubah_pada` (kolomnya wajib di server, jadi tidak pernah null). Jawaban rusak
 * tidak pernah tampil sebagai "belum diatur" yang dapat disimpan, dan penandanya tidak pernah dikirim balik.
 */
export function adalahVersiPlatform(nilai, platform) {
  if (!adalahObjek(nilai) || nilai.platform !== platform) return false;
  if (!teksAtauNull(nilai.pesan)) return false;
  if (!(nilai.diubah_oleh === null || Number.isInteger(nilai.diubah_oleh))) return false;
  const inti = [nilai.versi_terbaru, nilai.kode_build_terbaru, nilai.kode_build_minimum, nilai.url_unduh];
  if (inti.every((satu) => satu === null)) return nilai.diubah_pada === null;
  return typeof nilai.versi_terbaru === 'string'
    && adalahKodeBuild(nilai.kode_build_terbaru)
    && adalahKodeBuild(nilai.kode_build_minimum)
    && nilai.kode_build_minimum <= nilai.kode_build_terbaru
    && typeof nilai.url_unduh === 'string'
    && typeof nilai.diubah_pada === 'string' && POLA_WAKTU_ISO.test(nilai.diubah_pada);
}

export const adalahJawabanVersi = (data) => adalahObjek(data)
  && DAFTAR_PLATFORM.every((platform) => adalahVersiPlatform(data[platform], platform));

export const samaTersimpan = (a, b) => BIDANG_TERSIMPAN.every((bidang) => a[bidang] === b[bidang]);

/** Isian awal formulir. Android selalu memakai satu-satunya alamat yang sah. */
export function isianDariTersimpan(tersimpan) {
  const belum = adalahBelumDiatur(tersimpan);
  return {
    versi_terbaru: tersimpan.versi_terbaru ?? '',
    kode_build_terbaru: belum ? '' : String(tersimpan.kode_build_terbaru),
    kode_build_minimum: belum ? '1' : String(tersimpan.kode_build_minimum),
    url_unduh: tersimpan.platform === 'android' ? URL_UNDUH_ANDROID : (tersimpan.url_unduh ?? ''),
    pesan: tersimpan.pesan ?? '',
  };
}

// Bidang teks yang dipangkas spasi ujungnya sebelum dikirim (`susunBadan`). Kode build tidak dipangkas: spasi pada
// angka membuat isian tidak sah dan harus tetap terhitung agar galatnya tampil.
const BIDANG_DIPANGKAS = Object.freeze(['versi_terbaru', 'url_unduh', 'pesan']);
const nilaiKirim = (isian, bidang) => (BIDANG_DIPANGKAS.includes(bidang) ? isian[bidang].trim() : isian[bidang]);

/** Bidang yang nilai kirimnya berbeda dari nilai tersimpan. */
export function bidangBerubah(tersimpan, isian) {
  const awal = isianDariTersimpan(tersimpan);
  return BIDANG_ISIAN.filter((bidang) => nilaiKirim(awal, bidang) !== nilaiKirim(isian, bidang));
}

export const adaPerubahanIsian = (tersimpan, isian) => bidangBerubah(tersimpan, isian).length > 0;

/**
 * Sesudah data server berganti: bidang yang diubah pengguna dipertahankan, bidang lain mengikuti server, supaya isian
 * lama yang tidak disentuh tidak pernah mengembalikan nilai yang sudah diturunkan orang lain.
 */
export function gabungIsian(tersimpanLama, isian, tersimpanBaru) {
  const hasil = isianDariTersimpan(tersimpanBaru);
  for (const bidang of bidangBerubah(tersimpanLama, isian)) hasil[bidang] = isian[bidang];
  return hasil;
}

/** Nilai tersimpan satu bidang sebagai teks tampil. */
const teksTersimpan = (tersimpan, bidang) => (
  adalahBelumDiatur(tersimpan) ? 'Belum diatur' : String(tersimpan[bidang] ?? '') || 'Kosong'
);

/**
 * Bahan peninjauan saat data server berganti selagi ada isian yang belum disimpan.
 * - `perbedaan`: bidang yang nilai servernya berganti dari pijakan lama, atau yang isiannya diubah.
 * - `tertimpa`: bidang yang nilai servernya diganti bila isian dipertahankan lalu disimpan.
 * - `minimumTurun`: terisi bila isian yang dipertahankan menurunkan minimum di bawah nilai server.
 */
export function tinjauPerubahan(dasar, isian, server) {
  const diubah = bidangBerubah(dasar, isian);
  const gabungan = gabungIsian(dasar, isian, server);
  const perbedaan = BIDANG_ISIAN
    .filter((bidang) => diubah.includes(bidang) || dasar[bidang] !== server[bidang])
    .map((bidang) => ({
      bidang,
      lama: teksTersimpan(dasar, bidang),
      server: teksTersimpan(server, bidang),
      isian: nilaiKirim(isian, bidang) || 'Kosong',
      diubah: diubah.includes(bidang),
    }));
  const tertimpa = bidangBerubah(server, gabungan).map((bidang) => ({
    bidang, server: teksTersimpan(server, bidang), isian: nilaiKirim(gabungan, bidang) || 'Kosong',
  }));
  const minimum = bacaKodeBuild(gabungan.kode_build_minimum);
  const turun = !adalahBelumDiatur(server) && minimum !== null && minimum < server.kode_build_minimum;
  return { perbedaan, tertimpa, minimumTurun: turun ? { dari: server.kode_build_minimum, ke: minimum } : null };
}

/** Batas tertinggi kenaikan minimum: kode build terbaru yang SUDAH tersimpan; null pada pengaturan pertama. */
export const batasNaikMinimum = (tersimpan) => (
  adalahBelumDiatur(tersimpan) ? null : tersimpan.kode_build_terbaru
);

export const adalahNaikMinimum = (tersimpan, badan) => (
  !adalahBelumDiatur(tersimpan) && badan.kode_build_minimum > tersimpan.kode_build_minimum
);

/** @returns {number|null} */
function bacaKodeBuild(teks) {
  if (!POLA_KODE_BUILD.test(teks)) return null;
  const angka = Number(teks);
  return angka <= MAKS_KODE_BUILD ? angka : null;
}

function galatKodeBuild(label, teks) {
  if (teks === '') return `${label} wajib diisi.`;
  if (bacaKodeBuild(teks) === null) {
    return `${label} harus angka bulat 1 sampai ${MAKS_KODE_BUILD}, tanpa spasi, titik, koma, atau nol di depan.`;
  }
  return null;
}

function galatMinimum(tersimpan, isian) {
  const dasar = galatKodeBuild(LABEL_BIDANG.kode_build_minimum, isian.kode_build_minimum);
  if (dasar) return dasar;
  const minimum = bacaKodeBuild(isian.kode_build_minimum);
  if (adalahBelumDiatur(tersimpan)) {
    return minimum === 1 ? null : 'Pengaturan pertama wajib memakai kode build minimum 1.';
  }
  const batas = batasNaikMinimum(tersimpan);
  if (adalahNaikMinimum(tersimpan, { kode_build_minimum: minimum }) && minimum > batas) {
    return `Kode build minimum hanya boleh dinaikkan sampai ${batas} (kode build terbaru yang tersimpan). `
      + 'Simpan kode build terbaru lebih dulu, lalu naikkan minimum pada penyimpanan berikutnya.';
  }
  const terbaru = bacaKodeBuild(isian.kode_build_terbaru);
  if (terbaru !== null && minimum > terbaru) return 'Kode build minimum tidak boleh melebihi kode build terbaru.';
  return null;
}

function galatVersi(teks) {
  const bersih = teks.trim();
  if (bersih === '') return 'Versi terbaru wajib diisi.';
  if (bersih.length > PANJANG_MAKS_VERSI || !POLA_VERSI.test(bersih)) {
    return `Tulis versi seperti 3.0.0 atau 3.0.0-rc.1, paling panjang ${PANJANG_MAKS_VERSI} karakter.`;
  }
  return null;
}

function galatUrl(platform, teks) {
  const bersih = teks.trim();
  if (bersih === '') return 'Alamat unduh wajib diisi.';
  if (bersih.length <= PANJANG_MAKS_URL && POLA_URL_UNDUH[platform].test(bersih)) return null;
  if (platform === 'android') return `Alamat unduh Android harus persis ${URL_UNDUH_ANDROID}.`;
  return `Alamat unduh iOS harus berbentuk ${CONTOH_URL_UNDUH_IOS}: kode negara 2 huruf, nama berisi huruf kecil, `
    + 'angka, atau tanda hubung, dan tanpa parameter.';
}

/** Panjang pesan seperti yang dihitung server: sesudah dirapikan, per satuan kode UTF-16. */
export const panjangPesan = (teks) => teks.trim().length;

function galatPesan(teks) {
  const bersih = teks.trim();
  if (bersih === '') return null;
  if (bersih.length > PANJANG_MAKS_PESAN) return `Pesan paling panjang ${PANJANG_MAKS_PESAN} karakter.`;
  if (POLA_KONTROL.test(bersih) || /[<>]/.test(bersih) || POLA_ENTITAS_HTML.test(bersih)
    || POLA_TAUTAN_MARKDOWN.test(bersih) || POLA_SKEMA_BERBAHAYA.test(bersih)) {
    return 'Pesan harus teks biasa satu paragraf: tanpa tanda < atau >, entitas HTML, tautan Markdown, skema '
      + 'javascript atau data, dan karakter tersembunyi (termasuk emoji gabungan).';
  }
  return null;
}

/** @returns {Record<string, string>} galat per bidang; objek kosong berarti sah. */
export function validasiIsian(platform, tersimpan, isian) {
  const calon = {
    versi_terbaru: galatVersi(isian.versi_terbaru),
    kode_build_terbaru: galatKodeBuild(LABEL_BIDANG.kode_build_terbaru, isian.kode_build_terbaru),
    kode_build_minimum: galatMinimum(tersimpan, isian),
    url_unduh: galatUrl(platform, isian.url_unduh),
    pesan: galatPesan(isian.pesan),
  };
  return Object.fromEntries(Object.entries(calon).filter(([, pesan]) => pesan));
}

/** Badan PUT (ganti utuh, tepat lima bidang). Hanya dipanggil untuk isian yang sudah lolos `validasiIsian`. */
export function susunBadan(isian) {
  return {
    versi_terbaru: isian.versi_terbaru.trim(),
    kode_build_terbaru: Number(isian.kode_build_terbaru),
    kode_build_minimum: Number(isian.kode_build_minimum),
    url_unduh: isian.url_unduh.trim(),
    pesan: isian.pesan.trim() || null,
  };
}
