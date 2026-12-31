// Permintaan buka kunci dari guru ke Waka (K11, operasional.MD 69). Aturan murni, tanpa impor store atau env.
// Penanda dukungan server: dokumen pada daftar memuat kunci `permintaan_buka_kunci` (objek atau null). Tanpa kunci itu
// tidak ada tombol, tag, maupun catatan.
import { statusUnggah } from './perangkatAjarConfig.js';
import { LABEL_PERMINTAAN } from './statusGuru.js';

const didukung = (dokumen) => Boolean(dokumen) && Object.hasOwn(dokumen, 'permintaan_buka_kunci');

export const menungguKeputusan = (dokumen) => dokumen?.permintaan_buka_kunci?.status === 'MENUNGGU';

export const bisaMintaBukaKunci = (dokumen, now = new Date(), { arsip = false } = {}) => (
  !arsip && didukung(dokumen) && !menungguKeputusan(dokumen) && statusUnggah(dokumen, now).terkunci
);

export const bisaBatalPermintaan = (dokumen, { arsip = false } = {}) => !arsip && menungguKeputusan(dokumen);

/** Keterangan hasil permintaan terakhir pada dokumen yang masih terkunci; `''` bila tidak ada yang perlu dikatakan. */
export const catatanPermintaan = (dokumen, now = new Date()) => {
  const p = didukung(dokumen) ? dokumen.permintaan_buka_kunci : null;
  if (!p || !statusUnggah(dokumen, now).terkunci) return '';
  if (p.status === 'DITOLAK') {
    const catatan = typeof p.catatan_keputusan === 'string' ? p.catatan_keputusan.trim() : '';
    return `${LABEL_PERMINTAAN.DITOLAK}.${catatan ? ` Catatan Waka: ${catatan}` : ''}`;
  }
  if (p.status === 'DIBATALKAN' && p.ditutup_sistem) {
    return 'Permintaan sebelumnya ditutup karena pengampu atau kelas berubah.';
  }
  return '';
};

/** Dokumen terkunci pertama yang boleh diminta, untuk tombol pada catatan di atas daftar. */
export const calonPermintaan = (penugasanList, now = new Date()) => {
  for (const penugasan of penugasanList) {
    const dokumen = (penugasan.dokumen || []).find((d) => bisaMintaBukaKunci(d, now));
    if (dokumen) return { penugasan, dokumen };
  }
  return null;
};

export const ALASAN_MIN = 5;
export const ALASAN_MAKS = 500;

/** Dihitung per karakter sesudah spasi tepi dibuang, seperti `char_length` di server. */
export const alasanSah = (alasan) => {
  const panjang = [...String(alasan ?? '').trim()].length;
  return panjang >= ALASAN_MIN && panjang <= ALASAN_MAKS;
};

export const PESAN_ALASAN = `Alasan ${ALASAN_MIN} sampai ${ALASAN_MAKS} karakter.`;

const PESAN_KODE = Object.freeze({
  SEMESTER_ARSIP: 'Semester ini sudah diarsipkan, jadi kunci tidak bisa diminta dibuka.',
  PENUGASAN_BERPINDAH: 'Penugasan dokumen ini sudah berpindah. Daftar dimuat ulang.',
  DOKUMEN_TIDAK_TERKUNCI: 'Dokumen ini tidak terkunci. Daftar dimuat ulang.',
  PERMINTAAN_SUDAH_ADA: 'Permintaan untuk dokumen ini sudah ada dan menunggu keputusan. Daftar dimuat ulang.',
  PERMINTAAN_TIDAK_MENUNGGU: 'Permintaan ini sudah diputuskan atau dibatalkan. Daftar dimuat ulang.',
});

/** @returns {{ pesan: string, muatUlang: boolean }} */
export const pesanGalatBukaKunci = (error) => {
  const status = error?.response?.status;
  const kode = error?.response?.data?.kode;
  const hasil = (pesan, muatUlang = false) => ({ pesan, muatUlang });
  if (status === 409) return hasil(PESAN_KODE[kode] ?? 'Keadaan dokumen sudah berubah. Daftar dimuat ulang.', true);
  if (status === 404) {
    return kode === 'TIDAK_DITEMUKAN'
      ? hasil('Dokumen tidak ditemukan. Daftar dimuat ulang.', true)
      : hasil('Minta buka kunci belum tersedia di server yang sedang dipakai.');
  }
  if (status === 422) return hasil(PESAN_ALASAN);
  if (status === 429) return hasil('Terlalu banyak permintaan. Tunggu beberapa saat, lalu coba lagi.');
  if (status === 403) return hasil('Akun ini tidak memiliki akses ke Perangkat Ajar guru.');
  if (status === 401) return hasil('Sesi berakhir. Masuk kembali, lalu coba lagi.');
  if (!status) return hasil('Permintaan gagal. Periksa koneksi, lalu coba lagi.', true);
  return hasil('Permintaan gagal. Coba lagi beberapa saat lagi.', true);
};
