import {
  IconArchive, IconBook, IconBuilding, IconCalendar, IconCalendarDue, IconCalendarEvent, IconCalendarMonth, IconCalendarStats,
  IconCalendarTime, IconCategory, IconClock, IconClockHour4, IconDashboard, IconDeviceDesktop, IconFileText, IconLockOpen,
  IconReplace, IconSchool, IconStairs, IconSun, IconTargetArrow, IconUserCheck, IconUserOff, IconUserShield, IconUsers,
  IconUsersGroup,
} from '@tabler/icons-react';
import { uniqueId } from 'lodash';


// Butir layar Admin Sekolah yang dibuka lewat portal Waka. `layarWaka` = kunci layar di portals/aksesLayar.js: butirnya
// hanya tampil bila server mendukung dan layarnya sudah dibuka (saringMenuWaka di menuSekolah.js).
const layar = (title, icon, kunci) => ({
  id: uniqueId(), title, icon, href: `/dashboard/waka-kurikulum/${kunci}`, layarWaka: kunci,
});
// Subjudul kelompok yang isinya layar bersama: ikut hilang bila kelompoknya kosong.
const kelompok = (subheader) => ({ navlabel: true, subheader, kelompokWaka: true });

const MenuitemsWakaKurikulum = [
  {
    navlabel: true,
    subheader: 'Dashboard Waka Kurikulum',
  },
  {
    id: uniqueId(),
    title: 'Dashboard',
    icon: IconDashboard,
    href: '/dashboard/waka-kurikulum',
    chipColor: 'secondary',
  },
  {
    id: uniqueId(),
    title: 'Perangkat Ajar',
    icon: IconFileText,
    href: '',
    children: [
      {
        id: uniqueId(),
        title: 'Daftar Guru',
        icon: IconUsers,
        href: '/dashboard/waka-kurikulum/perangkat-ajar',
      },
      {
        id: uniqueId(),
        title: 'Permintaan Buka Kunci',
        icon: IconLockOpen,
        href: '/dashboard/waka-kurikulum/perangkat-ajar/permintaan-buka-kunci',
      },
      {
        id: uniqueId(),
        title: 'Tenggat',
        icon: IconCalendarDue,
        href: '/dashboard/waka-kurikulum/deadline',
      },
    ],
  },
  {
    id: uniqueId(),
    title: 'Beban Mengajar',
    icon: IconClockHour4,
    href: '/dashboard/waka-kurikulum/beban-mengajar',
  },
  {
    id: uniqueId(),
    title: 'Cakupan TP',
    icon: IconTargetArrow,
    href: '/dashboard/waka-kurikulum/cakupan-tp',
  },
  {
    id: uniqueId(),
    title: 'Laporan Kalender',
    icon: IconCalendarStats,
    href: '/dashboard/waka-kurikulum/laporan-kalender',
  },
  {
    id: uniqueId(),
    title: 'Arsip',
    icon: IconArchive,
    href: '/dashboard/waka-kurikulum/arsip',
  },
  kelompok('Penyusunan Jadwal'),
  layar('Mata Pelajaran', IconBook, 'mata-pelajaran'),
  layar('Guru Mata Pelajaran', IconUsersGroup, 'guru-mapel'),
  layar('Jam Pelajaran', IconClock, 'waktu'),
  layar('Jadwal Pelajaran', IconCalendarTime, 'jadwal-mapel'),
  layar('Agenda Akademik', IconCalendarEvent, 'agenda-akademik'),
  kelompok('Monitoring Harian'),
  layar('Sesi Mengajar', IconDeviceDesktop, 'sesi'),
  layar('Guru Piket', IconUserShield, 'guru-piket'),
  layar('Guru Pengganti', IconReplace, 'guru-pengganti'),
  layar('Izin Pegawai', IconUserOff, 'perizinan-pegawai'),
  kelompok('Data Sekolah'),
  {
    id: uniqueId(),
    title: 'Kelas dan Jurusan',
    icon: IconBuilding,
    href: '',
    children: [
      layar('Kelas', IconSchool, 'kelas'),
      layar('Tingkat', IconStairs, 'tingkat'),
      layar('Jurusan', IconCategory, 'jurusan'),
      layar('Wali Kelas', IconUserCheck, 'wali-kelas'),
    ],
  },
  {
    id: uniqueId(),
    title: 'Kalender dan Waktu',
    icon: IconCalendar,
    href: '',
    children: [
      layar('Hari', IconSun, 'hari'),
      layar('Kategori Waktu', IconCategory, 'kategori-waktu'),
      layar('Tahun Ajaran', IconCalendar, 'tahun-ajaran'),
      layar('Semester', IconCalendarMonth, 'semester-ajaran'),
    ],
  },
];

export default MenuitemsWakaKurikulum;
