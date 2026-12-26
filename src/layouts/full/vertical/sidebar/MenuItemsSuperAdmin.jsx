import {
    IconTrophy,
    IconAward,
    IconHealthRecognition,
    IconTargetArrow,
    IconDashboard,
    IconSchool,
    IconDeviceMobile,
    IconCalendarOff,
    IconCashBanknote,
  } from '@tabler/icons-react';
  
import { uniqueId } from 'lodash';
  
  const MenuitemsSuperAdmin = [
    {
        navlabel: true,
        subheader: 'Dashboard Super Admin',
    },
    {
      id: uniqueId(),
      title: 'Dashboard',
      icon: IconDashboard,
      href: '/dashboard/super-admin',
      chipColor: 'secondary'
    },
    {
        id: uniqueId(),
        title: 'Manajemen Sekolah',
        icon: IconAward,
        href: '',
        children: [
            {
                id: uniqueId(),
                title: 'Data Sekolah',
                icon: IconAward,
                href: '#',
            },
            {
                id: uniqueId(),
                title: 'Admin Sekolah',
                icon: IconAward,
                href: '/dashboard/super-admin/manajemen-sekolah/admin-sekolah',
            },
            {
                id: uniqueId(),
                title: 'Pendaftaran Sekolah',
                icon: IconAward,
                href: '/dashboard/super-admin/pendaftaran-sekolah',
            },
            {
                id: uniqueId(),
                title: 'Tambah Pendaftaran Sekolah',
                icon: IconAward,
                href: '/dashboard/super-admin/pendaftaran-sekolah/tambah',
            },
        ],
    },
    {
        id: uniqueId(),
        title: 'Fitur Tambahan Sekolah',
        icon: IconHealthRecognition,
        href: '/dashboard/super-admin/fitur-tambahan',
    },
    {
        id: uniqueId(),
        title: 'Guru Mandiri',
        icon: IconSchool,
        href: '/dashboard/super-admin/guru-mandiri',
    },
    {
        id: uniqueId(),
        title: 'Libur Nasional',
        icon: IconCalendarOff,
        href: '/dashboard/super-admin/libur-nasional',
    },
    {
        id: uniqueId(),
        title: 'Versi Aplikasi',
        icon: IconDeviceMobile,
        href: '/dashboard/super-admin/versi-aplikasi',
    },
    {
        id: uniqueId(),
        title: 'Persetujuan Kantin',
        icon: IconCashBanknote,
        href: '/dashboard/super-admin/kantin-persetujuan',
    },
    {
        id: uniqueId(),
        title: 'Pesan',
        icon: IconTrophy,
        href: '#'
    },
    {
        id: uniqueId(),
        title: 'Pengajuan',
        icon: IconTargetArrow,
        href: '#'
    },
    {
        id: uniqueId(),
        title: 'Status Kerja Sama',
        icon: IconTargetArrow,
        href: '#'
    },
    {
        id: uniqueId(),
        title: 'Manajemen Pengguna',
        icon: IconHealthRecognition,
        href: '#'
    },
  ];
  
  export default MenuitemsSuperAdmin;
  