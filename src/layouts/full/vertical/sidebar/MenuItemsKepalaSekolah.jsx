import {
  IconBuildingCommunity, IconCalendarStats, IconChalkboardTeacher, IconDashboard, IconDeviceDesktop, IconFileAnalytics, IconHelp, IconUserCheck,
  IconUserExclamation, IconUsers,
} from '@tabler/icons-react';
import { uniqueId } from 'lodash';


// Urutan: Ringkasan, Kehadiran Murid, Sesi Mengajar, Murid Perlu Perhatian, Kinerja Guru, Kehadiran Pegawai, Laporan Bulanan,
// Laporan Kalender, PMB, Bantuan dan Sumber Data.
// Kinerja Guru (DK-B) selalu tampil. Kehadiran Pegawai (presensi pegawai) berada sesudahnya dan hanya tampil bila fitur aktif.
const MenuitemsKepalaSekolah = [
  {
    navlabel: true,
    subheader: 'Dashboard Kepala Sekolah',
    // Label jabatan mengikuti bentuk pendidikan sekolah (menuSekolah.js).
    jabatanKepala: true,
  },
  {
    id: uniqueId(),
    title: 'Ringkasan',
    icon: IconDashboard,
    href: '/dashboard/kepala-sekolah',
    chipColor: 'secondary',
  },
  {
    id: uniqueId(),
    title: 'Kehadiran Murid',
    icon: IconUsers,
    href: '/dashboard/kepala-sekolah/kehadiran-murid',
  },
  {
    id: uniqueId(),
    title: 'Sesi Mengajar',
    icon: IconDeviceDesktop,
    href: '/dashboard/kepala-sekolah/sesi',
  },
  {
    id: uniqueId(),
    title: 'Murid Perlu Perhatian',
    icon: IconUserExclamation,
    href: '/dashboard/kepala-sekolah/murid-perlu-perhatian',
  },
  {
    id: uniqueId(),
    title: 'Kinerja Guru',
    icon: IconChalkboardTeacher,
    href: '/dashboard/kepala-sekolah/kinerja-guru',
  },
  {
    id: uniqueId(),
    title: 'Kehadiran Pegawai',
    icon: IconUserCheck,
    href: '/dashboard/kepala-sekolah/kehadiran-pegawai',
    // Tersembunyi saat sakelar presensi pegawai sekolah mati (menuSekolah.js).
    requiredFiturAktif: 'presensi_pegawai',
  },
  {
    id: uniqueId(),
    title: 'Laporan Bulanan',
    icon: IconFileAnalytics,
    href: '/dashboard/kepala-sekolah/laporan-bulanan',
  },
  {
    id: uniqueId(),
    title: 'Laporan Kalender',
    icon: IconCalendarStats,
    href: '/dashboard/kepala-sekolah/laporan-kalender',
  },
  {
    id: uniqueId(),
    title: 'PMB',
    icon: IconBuildingCommunity,
    href: '/dashboard/kepala-sekolah/pmb',
  },
  {
    id: uniqueId(),
    title: 'Bantuan dan Sumber Data',
    icon: IconHelp,
    href: '/dashboard/kepala-sekolah/bantuan',
  },
];

export default MenuitemsKepalaSekolah;
