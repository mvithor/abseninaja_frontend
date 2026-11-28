// Teks dan daftar halaman Jadwalkan Demo (`/jadwalkan-demo`). Disalin apa adanya
// dari desain kanvas (Demo.dc.html dan Demo-Seluler.dc.html). Teks dua versi
// berbentuk { web, mobile } dari gen/short.py. Tanda bintang pada judul
// (*kata*) = kata berwarna aksen. Kolom formulir dan teks bersama formulir ada
// di data/formulir.js.
//
// `verifikasi` (true atau teks label) = klaim yang belum diverifikasi. Penandanya
// tampil hanya bila flags.tampilkanPenandaDesain menyala.
//
// Dikonfirmasi pemilik 28 Nov 2026:
//  - "Demo gratis", "Tanpa komitmen / Tidak ada kewajiban sesudahnya"
//  - "Data aman", "Tanpa spam", "Dibalas lewat WhatsApp", "pada jam kerja"
//  - tiga jawaban FAQ (gratis, 30 sampai 45 menit, lewat video atau di sekolah)
import { IconLock, IconMessage, IconPlayerPlay, IconShieldCheck } from '@tabler/icons-react';

// `tanpaFormulir` = teks pengganti saat formulir tidak aktif (lib/teksFormulir.js).
const AJAKAN_SINGKAT = 'Hubungi tim lewat WhatsApp untuk menyepakati jadwal demo.';

export const META = {
  title: 'Jadwalkan Demo | Absenin Aja',
  description: 'Isi formulir singkat. Tim kami menghubungi lewat WhatsApp.',
  tanpaFormulir: { description: AJAKAN_SINGKAT },
};

const KARTU_TETAP = [
  { ikon: IconPlayerPlay, label: 'Demo gratis', sub: 'Sesuai jenjang dan ukuran sekolah', verifikasi: true }, // dikonfirmasi pemilik 28 Nov 2026
  { ikon: IconShieldCheck, label: 'Tanpa komitmen', sub: 'Tidak ada kewajiban sesudahnya', verifikasi: true }, // dikonfirmasi pemilik 28 Nov 2026
];

export const HERO = {
  id: 'judul-demo',
  eyebrow: 'Mulai dari sini',
  judul: 'Jadwalkan demo, *kami sesuaikan dengan sekolah Anda.*',
  sub: {
    web: 'Isi formulir singkat. Tim kami menghubungi lewat WhatsApp.',
    mobile: 'Isi formulir, kami hubungi lewat WhatsApp.',
  },
  kartu: [...KARTU_TETAP, { ikon: IconMessage, label: 'Dihubungi lewat WhatsApp', sub: 'Ke nomor yang Anda isi' }],
  tanpaFormulir: {
    sub: { web: AJAKAN_SINGKAT, mobile: 'Sepakati jadwal demo lewat WhatsApp.' },
    kartu: [...KARTU_TETAP, { ikon: IconMessage, label: 'Percakapan lewat WhatsApp', sub: 'Ke nomor resmi tim' }],
  },
};

export const FORMULIR = {
  judul: 'Formulir demo',
  teksKirim: 'Kirim Permintaan Demo',
  // Pesan awal tautan WhatsApp saat formulir tidak aktif. Tidak ada di desain.
  pesanWa: 'Halo Absenin Aja, saya ingin menjadwalkan demo untuk sekolah saya.',
  terkirim: {
    // "jam kerja" dikonfirmasi pemilik 28 Nov 2026
    sub: {
      web: 'Tim kami menghubungi Anda lewat WhatsApp pada jam kerja.',
      mobile: 'Dihubungi lewat WhatsApp jam kerja.',
    },
    langkah: ['Pesan WhatsApp dari tim masuk', 'Kita sepakati jadwal demo', 'Demo disesuaikan dengan sekolah'],
  },
  // Data aman, tanpa spam, dibalas lewat WhatsApp: dikonfirmasi pemilik 28 Nov 2026
  jaminan: [
    { ikon: IconLock, label: 'Data aman' },
    { ikon: IconMessage, label: 'Dibalas lewat WhatsApp' },
    { ikon: IconShieldCheck, label: 'Tanpa spam' },
  ],
  tanpaFormulir: {
    judul: 'Jadwalkan demo lewat WhatsApp',
    ajakan: 'Kirim pesan ke tim, lalu sebutkan nama sekolah dan kota.',
  },
};

const LANGKAH_BERIKUTNYA = [
  {
    judul: 'Pesan WhatsApp masuk',
    deskripsi: { web: 'Tim menyapa dan memastikan kebutuhan sekolah.', mobile: 'Tim menyapa dan memastikan kebutuhan.' },
  },
  { judul: 'Jadwal demo disepakati', deskripsi: 'Waktu dipilih sesuai kesediaan sekolah.' },
  {
    judul: 'Demo disesuaikan',
    deskripsi: {
      web: 'Modul yang ditunjukkan sesuai jenjang dan ukuran sekolah.',
      mobile: 'Modul sesuai jenjang dan ukuran sekolah.',
    },
  },
  { judul: 'Tanya jawab langsung', deskripsi: 'Semua pertanyaan dijawab tanpa tekanan.' },
];

export const BERIKUTNYA = {
  id: 'apa-yang-terjadi-berikutnya',
  eyebrow: 'Sesudah Anda kirim',
  judul: 'Apa yang *terjadi berikutnya*',
  langkah: LANGKAH_BERIKUTNYA,
  tanpaFormulir: {
    eyebrow: 'Sesudah pesan terkirim',
    langkah: [{ ...LANGKAH_BERIKUTNYA[0], judul: 'Tim membalas di WhatsApp' }, ...LANGKAH_BERIKUTNYA.slice(1)],
  },
};

export const FAQ = {
  id: 'tanya-jawab-demo',
  eyebrow: 'Pertanyaan demo',
  judul: 'Masih ada yang *ingin ditanyakan?*',
  butir: [
    {
      q: 'Apakah demo benar-benar gratis?',
      a: 'Ya. Demo tidak dipungut biaya dan tidak mengharuskan sekolah berlangganan.',
      verifikasi: true, // dikonfirmasi pemilik 28 Nov 2026
    },
    {
      q: 'Berapa lama demo berlangsung?',
      a: 'Sekitar 30 sampai 45 menit, disesuaikan dengan jumlah pertanyaan dari sekolah.',
      verifikasi: true, // dikonfirmasi pemilik 28 Nov 2026
    },
    {
      q: 'Apakah demo bisa dilakukan di sekolah?',
      a: 'Bisa. Demo dapat dilakukan lewat video atau langsung di sekolah, sesuai kesepakatan jadwal.',
      verifikasi: true, // dikonfirmasi pemilik 28 Nov 2026
    },
  ],
};
