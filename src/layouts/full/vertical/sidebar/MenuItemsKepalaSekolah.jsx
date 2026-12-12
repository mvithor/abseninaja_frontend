import { IconDashboard, IconUserCheck } from '@tabler/icons-react';
import { uniqueId } from 'lodash';


const MenuitemsKepalaSekolah = [
  {
    navlabel: true,
    subheader: 'Dashboard Kepala Sekolah',
  },
  {
    id: uniqueId(),
    title: 'Dashboard',
    icon: IconDashboard,
    href: '/dashboard/kepala-sekolah',
    chipColor: 'secondary',
  },
  {
    id: uniqueId(),
    title: 'Kehadiran Pegawai',
    icon: IconUserCheck,
    href: '/dashboard/kepala-sekolah/kehadiran-pegawai',
  },
];

export default MenuitemsKepalaSekolah;
