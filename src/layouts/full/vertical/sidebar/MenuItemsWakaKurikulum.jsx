import { IconDashboard, IconFileText, IconUsers, IconCalendarDue, IconArchive, IconCalendarStats, IconLockOpen, IconClockHour4, IconTargetArrow } from '@tabler/icons-react';
import { uniqueId } from 'lodash';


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
];

export default MenuitemsWakaKurikulum;
