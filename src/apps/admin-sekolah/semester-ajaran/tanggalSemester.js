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
// Penanda yang diteruskan ke induk saat pemilih menahan tanggal yang diketik tetapi tidak sah (31/02/2026,
// bagian yang terhapus). Bukan 'YYYY-MM-DD' sehingga bacaTanggal pasti menolaknya, dan rencanaSimpanTanggal
// menahan simpan dengan PESAN_TANGGAL_TIDAK_SAH, seperti validity.badInput pada input date lama.
export const PENANDA_TANGGAL_TIDAK_SAH = 'tidak-sah';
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

export const MINGGU_WAJAR_MIN = 14;
export const MINGGU_WAJAR_MAKS = 30;
const MS_PER_HARI = 86_400_000;

// nomor hari kalender di UTC (tanpa jam musim), hanya untuk menghitung selisih
const nomorHari = (t) => {
  const utc = new Date(Date.UTC(2000, 0, 1));
  utc.setUTCFullYear(t.tahun, t.bulan - 1, t.hari);
  return utc.getTime() / MS_PER_HARI;
};

/**
 * Lama semester dalam minggu. Definisi: banyaknya hari kalender TERMASUK kedua ujung (sama dengan server) dibagi 7,
 * dibulatkan ke bilangan bulat TERDEKAT (sisa 4 hari atau lebih naik). Jadi 95-101 hari = 14 minggu, 207-213 hari = 30.
 * Null bila salah satu tanggal tidak sah.
 */
export function jumlahMingguSemester(mulai, selesai) {
  const a = bacaTanggal(mulai);
  const b = bacaTanggal(selesai);
  if (!a || !b) return null;
  return Math.round((nomorHari(b) - nomorHari(a) + 1) / 7);
}

/** Isi dialog konfirmasi; `janggal` bila lamanya (angka yang ditampilkan) di luar 14-30 minggu. */
export function ringkasanKonfirmasiTanggal(mulai, selesai) {
  const minggu = jumlahMingguSemester(mulai, selesai);
  const lama = minggu < 1 ? 'kurang dari 1 minggu' : `${minggu} minggu`;
  let arah = '';
  if (minggu < MINGGU_WAJAR_MIN) arah = `kurang dari ${MINGGU_WAJAR_MIN} minggu`;
  else if (minggu > MINGGU_WAJAR_MAKS) arah = `lebih dari ${MINGGU_WAJAR_MAKS} minggu`;
  return {
    minggu,
    pesan: `Semester berlangsung ${lama} (${formatRentangTanggal(mulai, selesai)}). Benar?`,
    janggal: Boolean(arah),
    peringatan: arah
      ? `Lama semester ini ${arah}, tidak seperti biasanya. Rekap guru mengikuti tanggal ini, `
        + 'sehingga tanggal yang salah membuat rekap terpotong atau keliru.'
      : '',
  };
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
 * dibangun menjadi badan permintaan, dan `konfirmasi` (hanya tanggal baru atau berubah) wajib disetujui lebih dulu. Tanggal yang tidak berubah dari yang tersimpan tidak ikut dikirim (server
 * mempertahankannya), sehingga simpan hal lain tidak menimpa tanggal.
 */
export function rencanaSimpanTanggal(isian, {
  tersimpan = TANPA_TANGGAL, diragukan = false, sudahAktif = false, terkunciTersimpan = false, serverLama = false,
} = {}) {
  const mulai = teks(isian?.tanggal_mulai);
  const selesai = teks(isian?.tanggal_selesai);
  const tahan = (galat) => ({ galat, isian: null, konfirmasi: null });

  if (!mulai && !selesai && (tersimpan.mulai || tersimpan.selesai)) {
    const rentang = formatRentangTanggal(tersimpan.mulai, tersimpan.selesai);
    return tahan(
      `Tanggal yang sudah tersimpan belum dapat dikosongkan. Isi kembali${rentang ? ` (${rentang})` : ''} `
      + 'atau ganti dengan tanggal lain.',
    );
  }
  // Tanggal tidak sah yang tampak di layar menahan simpan lebih dulu, apa pun keadaan pasangannya dan status aktif.
  if (mulai === PENANDA_TANGGAL_TIDAK_SAH || selesai === PENANDA_TANGGAL_TIDAK_SAH) return tahan(PESAN_TANGGAL_TIDAK_SAH);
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
    konfirmasi: berubah ? ringkasanKonfirmasiTanggal(mulai, selesai) : null,
  };
}

export const KETERANGAN_TANGGAL = 'Rekap guru mengikuti tanggal ini.';

/** Keterangan di bawah isian tanggal. */
export function keteranganTanggal({
  tersimpan = TANPA_TANGGAL, aktif = false, sudahAktif = false, terkunci = false,
} = {}) {
  if (terkunci) {
    return 'Semester terkunci, sehingga tanggal tidak dapat diubah. Buka kunci lalu simpan lebih dulu.';
  }
  const bagian = [KETERANGAN_TANGGAL];
  if (!tersimpan.mulai && aktif) {
    bagian.push(sudahAktif
      ? 'Semester aktif ini belum bertanggal; lengkapi agar rekap sesuai.'
      : 'Wajib diisi untuk mengaktifkan semester.');
  }
  if (tersimpan.mulai) bagian.push('Tanggal yang sudah tersimpan dapat diganti, tetapi belum dapat dikosongkan.');
  return bagian.join(' ');
}
