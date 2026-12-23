import { IconArchive, IconCalendarStats, IconDashboard, IconFileText, IconSpeakerphone } from '@tabler/icons-react';
import { uniqueId } from 'lodash';


const MenuitemsGuruSekolah = [
  {
    navlabel: true,
    subheader: 'Dashboard Guru Sekolah',
  },
  {
    id: uniqueId(),
    title: 'Dashboard',
    icon: IconDashboard,
    href: '/dashboard/guru-sekolah',
    chipColor: 'secondary',
  },
  {
    id: uniqueId(),
    title: 'Perangkat Ajar',
    icon: IconFileText,
    href: '/dashboard/guru-sekolah/perangkat-ajar',
  },
  {
    id: uniqueId(),
    title: 'Laporan Kalender',
    icon: IconCalendarStats,
    href: '/dashboard/guru-sekolah/laporan-kalender',
  },
  {
    id: uniqueId(),
    title: 'Pengumuman',
    icon: IconSpeakerphone,
    href: '/dashboard/guru-sekolah/pengumuman',
  },
  {
    id: uniqueId(),
    title: 'Arsip',
    icon: IconArchive,
    href: '/dashboard/guru-sekolah/arsip',
  },
];

export default MenuitemsGuruSekolah;
