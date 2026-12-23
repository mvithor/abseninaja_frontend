import { IconDownload, IconFingerprint } from '@tabler/icons-react';
import { uniqueId } from 'lodash';

// Portal Presensi Pegawai (operasional.MD backend 38): presensi harian guru dan staf untuk pemantauan kepala sekolah.
const MenuitemsPresensiPegawai = [
  {
    navlabel: true,
    subheader: 'Presensi Pegawai',
  },
  {
    id: uniqueId(),
    title: 'Presensi',
    icon: IconFingerprint,
    href: '/dashboard/presensi-pegawai',
  },
  {
    id: uniqueId(),
    title: 'Unduh',
    icon: IconDownload,
    href: '/dashboard/presensi-pegawai/unduh',
  },
];

export default MenuitemsPresensiPegawai;
