import { IconArchive } from '@tabler/icons-react';
import { uniqueId } from 'lodash';

// Portal Guru Arsip hanya berisi Arsip (operasional.MD 28.11.1).
const MenuitemsGuruArsip = [
  {
    navlabel: true,
    subheader: 'Guru Arsip',
  },
  {
    id: uniqueId(),
    title: 'Arsip',
    icon: IconArchive,
    href: '/dashboard/guru-arsip',
  },
];

export default MenuitemsGuruArsip;
