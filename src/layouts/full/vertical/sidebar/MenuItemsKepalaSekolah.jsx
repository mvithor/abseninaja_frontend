import {
  IconBuildingCommunity, IconChalkboardTeacher, IconDashboard, IconHelp, IconUserCheck, IconUserExclamation, IconUsers,
} from '@tabler/icons-react';
import { uniqueId } from 'lodash';


// Urutan: Ringkasan, Kehadiran Murid, Murid Perlu Perhatian, Kinerja Guru, Kehadiran Pegawai, PMB, Bantuan dan Sumber Data.
// Kinerja Guru (DK-B) disisipkan sesudah Murid Perlu Perhatian dan sebelum menu presensi pegawai dari paket lain.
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
    title: 'Kinerja Guru',
    icon: IconChalkboardTeacher,
    href: '/dashboard/kepala-sekolah/kinerja-guru',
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
