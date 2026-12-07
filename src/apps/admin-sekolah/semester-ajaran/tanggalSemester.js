/**
 * Keputusan murni tanggal mulai dan selesai semester (W9-1).
 * Tanggal diperlakukan sebagai tanggal KALENDER berbentuk teks `YYYY-MM-DD`: tidak pernah lewat `new Date(teks)` atau
 * zona waktu perangkat, sehingga hasilnya sama di WIB, WIT, maupun zona di barat UTC.
 */

const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export const PESAN_TANGGAL_BERPASANGAN = 'Isi tanggal mulai dan tanggal selesai berpasangan, atau kosongkan keduanya.';
export const PESAN_TANGGAL_TIDAK_SAH = 'Tanggal semester tidak sah. Periksa hari, bulan, dan tahunnya.';
export const PESAN_TANGGAL_URUTAN = 'Tanggal selesai harus sesudah tanggal mulai.';
export const PESAN_TANGGAL_WAJIB = 'Tanggal mulai dan tanggal selesai wajib diisi untuk mengaktifkan semester.';
export const PESAN_TANGGAL_TERKUNCI = (
  'Semester terkunci. Buka kunci lalu simpan lebih dulu, kemudian isi tanggal dan aktifkan semester.'
);

/** `{ tahun, bulan, hari }` dari teks `YYYY-MM-DD` yang merupakan tanggal nyata, selain itu null. */
export function bacaTanggal(teks) {
  const cocok = typeof teks === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(teks) : null;
  if (!cocok) return null;
  const [tahun, bulan, hari] = cocok.slice(1).map(Number);
  const utc = new Date(Date.UTC(2000, 0, 1));
  utc.setUTCFullYear(tahun, bulan - 1, hari);
  const nyata = utc.getUTCFullYear() === tahun && utc.getUTCMonth() === bulan - 1 && utc.getUTCDate() === hari;
  return nyata ? { tahun, bulan, hari } : null;
}

const hariBulan = (t) => `${t.hari} ${NAMA_BULAN[t.bulan - 1]}`;

/** "13 Juli – 19 Desember 2026"; tahun ditulis di kedua ujung bila berbeda. Teks kosong bila salah satu tidak sah. */
export function formatRentangTanggal(mulai, selesai) {
  const a = bacaTanggal(mulai);
  const b = bacaTanggal(selesai);
  if (!a || !b) return '';
  const awal = a.tahun === b.tahun ? hariBulan(a) : `${hariBulan(a)} ${a.tahun}`;
  return `${awal} – ${hariBulan(b)} ${b.tahun}`;
}

const teks = (nilai) => (typeof nilai === 'string' ? nilai.trim() : '');

/** Tanggal tersimpan dari detail/baris semester; `''` untuk null maupun server lama yang tidak mengirim bidangnya. */
export function tanggalTersimpan(detail) {
  return { mulai: teks(detail?.tanggal_mulai), selesai: teks(detail?.tanggal_selesai) };
}

const TANPA_TANGGAL = Object.freeze({ mulai: '', selesai: '' });

/** Detail dari server lama: bidang tanggal tidak dikirim sama sekali (server baru mengirim `null` bila belum diisi). */
export const serverTanpaTanggal = (detail) => Boolean(detail) && detail.tanggal_mulai === undefined;

/**
 * Rencana simpan dari isian form: `galat` terisi = ditahan tanpa permintaan; selain itu `isian` adalah isian yang boleh
 * dibangun menjadi badan permintaan. Tanggal yang tidak berubah dari yang tersimpan tidak ikut dikirim (server
 * mempertahankannya), sehingga simpan hal lain tidak menimpa tanggal.
 */
export function rencanaSimpanTanggal(isian, {
  tersimpan = TANPA_TANGGAL, diragukan = false, sudahAktif = false, terkunciTersimpan = false, serverLama = false,
} = {}) {
  const mulai = teks(isian?.tanggal_mulai);
  const selesai = teks(isian?.tanggal_selesai);
  const tahan = (galat) => ({ galat, isian: null });

  if (!mulai && !selesai && (tersimpan.mulai || tersimpan.selesai)) {
    const rentang = formatRentangTanggal(tersimpan.mulai, tersimpan.selesai);
    return tahan(
      `Tanggal yang sudah tersimpan belum dapat dikosongkan. Isi kembali${rentang ? ` (${rentang})` : ''} `
      + 'atau ganti dengan tanggal lain.',
    );
  }
  if (Boolean(mulai) !== Boolean(selesai)) return tahan(PESAN_TANGGAL_BERPASANGAN);
  // W9-1: wajib hanya saat membuat semester aktif atau mengubah nonaktif menjadi aktif (sama dengan server).
  const akanAktif = isian?.is_aktif === true || isian?.is_aktif === 'true';
  if (!mulai && akanAktif && !sudahAktif && !serverLama) {
    return tahan(terkunciTersimpan ? PESAN_TANGGAL_TERKUNCI : PESAN_TANGGAL_WAJIB);
  }
  if (mulai) {
    if (!bacaTanggal(mulai) || !bacaTanggal(selesai)) return tahan(PESAN_TANGGAL_TIDAK_SAH);
    // teks YYYY-MM-DD yang sah urut sama dengan urut tanggalnya
    if (selesai <= mulai) return tahan(PESAN_TANGGAL_URUTAN);
  }

  const berubah = Boolean(mulai) && (diragukan || mulai !== tersimpan.mulai || selesai !== tersimpan.selesai);
  return {
    galat: '',
    isian: { ...isian, tanggal_mulai: berubah ? mulai : '', tanggal_selesai: berubah ? selesai : '' },
  };
}

export const KETERANGAN_TANGGAL = 'Rekap guru mengikuti tanggal ini.';

/** Keterangan di bawah isian tanggal. */
export function keteranganTanggal({ tersimpan = TANPA_TANGGAL, aktif = false, sudahAktif = false } = {}) {
  const bagian = [KETERANGAN_TANGGAL];
  if (!tersimpan.mulai && aktif) {
    bagian.push(sudahAktif
      ? 'Semester aktif ini belum bertanggal; lengkapi agar rekap sesuai.'
      : 'Wajib diisi untuk mengaktifkan semester.');
  }
  if (tersimpan.mulai) bagian.push('Tanggal yang sudah tersimpan dapat diganti, tetapi belum dapat dikosongkan.');
  return bagian.join(' ');
}
