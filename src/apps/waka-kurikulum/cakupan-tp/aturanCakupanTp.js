// Aturan layar Cakupan TP Waka Kurikulum. Murni (tanpa React dan axios). Kontrak: operasional.MD backend bagian 56.
// Angka berasal dari server; yang dihitung di sini hanya persentase ringkasan dan panjang batang.
import { bandingkanKelas } from '../../admin-sekolah/guru-piket/aturan.js';

export const BELUM_ADA_TP = 'Belum ada TP';

export const CARA_MEMBACA = Object.freeze([
  ['TP tercatat', 'TP yang sudah ditandai di jurnal paling sedikit satu kali, dari seluruh TP mapel itu.'],
  ['Pertemuan berjurnal', 'Tanggal mengajar yang diisi jurnal.'],
  ['Jurnal tanpa TP', 'Pertemuan berjurnal yang belum menandai satu pun TP.'],
  [BELUM_ADA_TP, 'Daftar TP belum disusun di LAD. Ini bukan 0 persen.'],
  ['Yang dihitung', 'Hanya jurnal guru pengampu. Jurnal guru pengganti tidak ikut. Urutan mengikuti kelas dan mapel, bukan peringkat.'],
]);

export const PESAN_LAD_MATI = 'Fitur LAD belum menyala di sekolah ini, jadi belum ada TP yang dapat dihitung. Jumlah pertemuan '
  + 'berjurnal tetap ditampilkan.';
export const PESAN_TANPA_SEMESTER = 'Belum ada semester aktif. Minta admin sekolah mengaktifkan semester, atau pilih semester lain '
  + 'bila tersedia.';

export const OPSI_STATUS = Object.freeze([
  ['', 'Semua status'],
  ['belum_ada_tp_tercatat', 'Belum satu pun TP'],
  ['sebagian', 'Sebagian tercatat'],
  ['lengkap', 'Semua TP tercatat'],
  ['belum_ada_daftar_tp', BELUM_ADA_TP],
]);

export const adaTp = (pengampu) => pengampu?.jumlah_tp > 0;
export const offeringAdaTp = (offering) => offering.pengampu.some(adaTp);

/** Satu baris per pengampu, urutan server (kelas lalu mapel) dipertahankan. */
export const barisPengampu = (data) => data.flatMap((o) => o.pengampu.map((g) => ({
  kunci: `${o.offering_id}.${g.guru_id}`,
  offeringId: o.offering_id,
  mapel: o.mapel?.nama ?? '-',
  kelas: o.kelas?.nama ?? '-',
  pengampu: g,
})));

/**
 * Server mengurutkan nama kelas menurut abjad (IX sebelum VII). Bila semua baris ada di satu halaman, urutannya VII,
 * VIII, IX; bila berhalaman-halaman, urutan server dipertahankan supaya kelas tidak meloncat antarhalaman.
 */
export const urutkanKelas = (baris, total, perHalaman) => (
  total > perHalaman ? baris : [...baris].sort((a, b) => bandingkanKelas(a.kelas, b.kelas))
);

/** Panjang batang dan persentase; null bila penyebutnya tidak ada. */
export const persen = (bagian, semua) => (
  Number.isFinite(bagian) && semua > 0 ? Math.round((bagian / semua) * 100) : null
);

export const angka = (n) => (Number.isFinite(n) ? n.toLocaleString('id-ID') : null);

const FORMAT_PENDEK = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' });
export const tanggalPendek = (nilai) => {
  const t = new Date(`${String(nilai).slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(t.getTime()) ? '-' : FORMAT_PENDEK.format(t);
};

export const rentangTp = (tp) => (
  tp.pertama === tp.terakhir ? tanggalPendek(tp.pertama) : `${tanggalPendek(tp.pertama)} sampai ${tanggalPendek(tp.terakhir)}`
);

/** TP per bab dalam urutan server; `ada` dihitung dari seluruh TP bab, `tampil` sesuai saringan semua/belum/sudah. */
export function kelompokBab(daftar, saring) {
  const bab = new Map();
  daftar.forEach((tp) => {
    const nama = tp.bab || 'Tanpa bab';
    if (!bab.has(nama)) bab.set(nama, { nama, jumlah: 0, ada: 0, tampil: [] });
    const b = bab.get(nama);
    const sudah = tp.jumlah_pertemuan > 0;
    b.jumlah += 1;
    if (sudah) b.ada += 1;
    if (saring === 'semua' || (saring === 'sudah') === sudah) b.tampil.push(tp);
  });
  return [...bab.values()].filter((b) => b.tampil.length);
}
