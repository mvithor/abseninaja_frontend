import {
  IconBuildingCommunity, IconDashboard, IconHelp, IconUserCheck, IconUserExclamation, IconUsers,
} from '@tabler/icons-react';
import { uniqueId } from 'lodash';


// Urutan: Ringkasan, Kehadiran Murid, Murid Perlu Perhatian, PMB, Bantuan dan Sumber Data.
// Menu presensi pegawai dari paket lain disisipkan di antara Murid Perlu Perhatian dan PMB.
const MenuitemsKepalaSekolah = [
  {
    navlabel: true,
    subheader: 'Dashboard Kepala Sekolah',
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
    title: 'Murid Perlu Perhatian',
    icon: IconUserExclamation,
    href: '/dashboard/kepala-sekolah/murid-perlu-perhatian',
  },
  {
    id: uniqueId(),
    title: 'Kehadiran Pegawai',
    icon: IconUserCheck,
    href: '/dashboard/kepala-sekolah/kehadiran-pegawai',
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
