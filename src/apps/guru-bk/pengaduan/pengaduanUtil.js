// Aturan tampilan pengaduan anonim Guru BK (rancangan `dasbor-guru-bk.html`, bagian .ad-*). Murni, tanpa React.

export const URL_PENGADUAN = '/dashboard/guru-bk/pengaduan';
export const STATUS_AKTIF = ['baru', 'ditinjau', 'ditindaklanjuti'];

/** Batas balasan untuk pelapor (penghitung 0/500 pada rancangan). */
export const BATAS_BALASAN = 500;

/** Contoh balasan pertama dari rancangan, ditulis tanpa kata ganti. Selalu boleh diubah sebelum dikirim. */
export const TEMPLATE_BALASAN = [
  'Terima kasih sudah berani melapor. Laporan ini sudah kami terima dan akan kami tindak lanjuti. Jangan merasa sendirian.',
  'Terima kasih sudah melapor. Bila bersedia, ceritakan sedikit lebih lanjut kapan dan di mana kejadian ini terjadi. Nama tidak perlu disebut.',
  'Kami di sini untuk membantu. Bila perlu bicara langsung, silakan datang ke ruang BK kapan saja tanpa harus menyebut laporan ini.',
];

/** Potong di batas kata (rancangan adCut), diakhiri elipsis. */
export const potongKata = (teks, maks = 88) => {
  const s = String(teks ?? '');
  return s.length > maks ? `${s.slice(0, maks).replace(/\s+\S*$/, '')}…` : s;
};

/** "Rahmat Hidayat, S.Pd." menjadi "Rahmat Hidayat". */
export const namaTanpaGelar = (nama) => String(nama ?? '').split(',')[0].trim();

/** Lama sejak `iso` tanpa kata "lalu": "5 menit", "3 jam", "2 hari". Null bila tanggalnya kosong atau tidak sah. */
export const lamaSejak = (iso, kini = Date.now()) => {
  const waktu = iso ? new Date(iso).getTime() : NaN;
  if (!Number.isFinite(waktu)) return null;
  const menit = Math.max(0, Math.floor((kini - waktu) / 60000));
  if (menit < 60) return `${menit} menit`;
  const jam = Math.floor(menit / 60);
  return jam < 24 ? `${jam} jam` : `${Math.floor(jam / 24)} hari`;
};

/** "Belum dibalas 2 jam"; tanpa lamanya bila tanggalnya tidak diketahui. */
const denganLama = (label, iso, kini) => [label, lamaSejak(iso, kini)].filter(Boolean).join(' ');

/** Baris menunggu pada kartu papan, dari data daftar. Null bila tidak ada yang ditunggu. */
export const tungguKartu = (p, kini = Date.now()) => {
  if (!STATUS_AKTIF.includes(p.status?.kode)) return null;
  if (p.menunggu_balasan) return denganLama('Menunggu balasan BK', p.diperbarui_pada, kini);
  if ((p.jumlah_pesan ?? 0) === 0) return denganLama('Belum dibalas', p.dibuat_pada, kini);
  return null;
};

/** Baris menunggu pada rincian, dari pesan terakhir (rancangan adWait). */
export const tungguRincian = (p, kini = Date.now()) => {
  if (!STATUS_AKTIF.includes(p.status?.kode)) return null;
  const akhir = p.percakapan?.[p.percakapan.length - 1];
  if (akhir?.dari === 'bk') return null;
  return akhir
    ? denganLama('Menunggu balasan BK', akhir.waktu, kini)
    : denganLama('Belum dibalas', p.dibuat_pada, kini);
};
