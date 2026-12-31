import {
  IconBallFootball,
  IconCalendarCheck,
  IconChartBar,
  IconClipboardList,
  IconClock,
  IconDots,
  IconForms,
  IconHome,
  IconMailForward,
  IconSchool,
  IconSpeakerphone,
  IconToolsKitchen2,
  IconTrophy,
} from '@tabler/icons-react';

// Menu portal orang tua. `utama` = tampil langsung (bilah bawah ponsel / header desktop),
// lainnya masuk "Lainnya".
export const URL_WALI = '/dashboard/wali';
export const URL_DATA_ANAK = `${URL_WALI}/data-anak`;

// "Isi Data Anak" (DataAnakWali, IsiDataWali) memanggil /api/v1/wali/*. Bila false: menu ini dan kartunya di Beranda tidak
// tampil, rute `data-anak` dan `isi/...` kembali ke beranda, dan tidak ada permintaan /wali/ (uji "penanda bawaan" di
// kesiapanIsiDataAnak.test.js ikut disesuaikan).
export const ISI_DATA_ANAK_SIAP = true;

const SEMUA_MENU_WALI = [
  { kode: 'beranda', label: 'Beranda', path: URL_WALI, ikon: IconHome, ponsel: true, desktop: true },
  { kode: 'kehadiran', label: 'Kehadiran', path: `${URL_WALI}/kehadiran`, ikon: IconCalendarCheck, ponsel: true, desktop: true },
  { kode: 'jadwal', label: 'Jadwal', path: `${URL_WALI}/jadwal`, ikon: IconClock, ponsel: true, desktop: true },
  { kode: 'tugas', label: 'Tugas', path: `${URL_WALI}/tugas`, ikon: IconClipboardList, ponsel: true, desktop: true },
  { kode: 'nilai', label: 'Nilai', path: `${URL_WALI}/nilai`, ikon: IconChartBar, desktop: true, sub: 'Nilai per mata pelajaran' },
  { kode: 'izin', label: 'Izin & Sakit', path: `${URL_WALI}/izin`, ikon: IconMailForward, desktop: true, sub: 'Ajukan izin dan lihat riwayatnya' },
  { kode: 'kantin', label: 'Kantin', path: `${URL_WALI}/kantin`, ikon: IconToolsKitchen2, sub: 'Saldo jajan, riwayat, dan batas harian' },
  // Tidak ikut kartu akses cepat Beranda (jumlahnya dibatasi); dibuka lewat "Lainnya" dan notifikasi.
  { kode: 'pengumuman', label: 'Pengumuman', path: `${URL_WALI}/pengumuman`, ikon: IconSpeakerphone, sub: 'Pengumuman dari sekolah', tanpaAksesCepat: true },
  { kode: 'prestasi', label: 'Prestasi', path: `${URL_WALI}/prestasi`, ikon: IconTrophy, sub: 'Prestasi akademik dan non-akademik' },
  { kode: 'ekskul', label: 'Ekskul', path: `${URL_WALI}/ekskul`, ikon: IconBallFootball, sub: 'Ekskul anak dan jadwalnya' },
  { kode: 'guru', label: 'Guru & Staf', path: `${URL_WALI}/guru`, ikon: IconSchool, sub: 'Wali kelas, guru mapel, dan staf' },
  { kode: 'data-anak', label: 'Isi Data Anak', path: URL_DATA_ANAK, ikon: IconForms, sub: 'Ekonomi, alamat, kesehatan, transportasi' },
];

export const MENU_WALI = SEMUA_MENU_WALI.filter((m) => ISI_DATA_ANAK_SIAP || m.kode !== 'data-anak');

export const MENU_LAINNYA = { kode: 'lainnya', label: 'Lainnya', path: `${URL_WALI}/lainnya`, ikon: IconDots };

/** Menu yang sedang aktif untuk path tertentu (prefix terpanjang). */
export const menuAktif = (pathname) => {
  const p = pathname.replace(/\/+$/, '');
  if (p === URL_WALI) return 'beranda';
  if (p.startsWith(`${URL_WALI}/isi/`)) return 'data-anak';
  const cocok = [...MENU_WALI, MENU_LAINNYA].filter((m) => m.path !== URL_WALI && p.startsWith(m.path));
  return cocok.sort((a, b) => b.path.length - a.path.length)[0]?.kode || null;
};
