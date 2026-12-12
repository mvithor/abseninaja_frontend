import { IconFingerprint, IconHistory } from '@tabler/icons-react';
import { uniqueId } from 'lodash';

// Portal Presensi Pegawai (operasional.MD backend 38): presensi harian guru dan staf untuk pemantauan kepala sekolah.
const MenuitemsPresensiPegawai = [
  {
    navlabel: true,
    subheader: 'Presensi Pegawai',
  },
  {
    id: uniqueId(),
    title: 'Presensi Hari Ini',
    icon: IconFingerprint,
    href: '/dashboard/presensi-pegawai',
  },
  {
    id: uniqueId(),
    title: 'Riwayat',
    icon: IconHistory,
    href: '/dashboard/presensi-pegawai/riwayat',
  },
];

export default MenuitemsPresensiPegawai;
