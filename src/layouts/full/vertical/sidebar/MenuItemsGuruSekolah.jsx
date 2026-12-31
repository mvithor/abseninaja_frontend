import {
  IconArchive, IconCalendarStats, IconChecklist, IconClipboardList, IconDashboard, IconFileText, IconSpeakerphone, IconTable,
} from '@tabler/icons-react';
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
    title: 'Tugas',
    icon: IconClipboardList,
    href: '/dashboard/guru-sekolah/tugas',
  },
  {
    id: uniqueId(),
    title: 'Penilaian',
    icon: IconChecklist,
    href: '/dashboard/guru-sekolah/penilaian',
  },
  {
    id: uniqueId(),
    title: 'Nilai',
    icon: IconTable,
    href: '/dashboard/guru-sekolah/nilai',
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
