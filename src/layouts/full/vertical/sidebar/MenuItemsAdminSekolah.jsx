import {
    IconBook2, IconBriefcase, IconBuilding, IconQrcode, IconScan, IconCalendarTime, 
    IconPhotoDown, IconFiles, IconSchool, IconWallet, IconDashboard, IconSettings, 
    IconCalendarStats, IconDownload, IconUsers, IconClock, IconMapPin, IconCategory, IconCalendarEvent,
    IconChartBar, IconUser, IconBuildingArch, IconBooks, IconCategory2, IconCalendar, 
    IconBell, IconCoin, IconCreditCard, IconPoint, IconClipboardText, IconMessage,IconKey, 
    IconTemplate, IconBroadcast, IconClock2, IconTrophy, IconBrandWhatsapp, IconPhone, 
    IconLicense, IconUsersGroup, IconDatabase, IconActivity, IconFileDownload, IconCalendarClock, IconUserOff, IconToolsKitchen2, IconFingerprint, IconVolume
  } from '@tabler/icons-react';
  
  import { uniqueId } from 'lodash';
  
  const MenuitemsAdminSekolah = [
    {
        navlabel: true,
        subheader: 'Dashboard Admin Sekolah',
    },
    {
      id: uniqueId(),
      title: 'Dashboard',
      icon: IconDashboard,
      href: '/dashboard/admin-sekolah',
      chipColor: 'secondary'
    },
    {
        id: uniqueId(),
        title: 'Identitas Sekolah',
        icon: IconBuilding,
        href: '/dashboard/admin-sekolah/identitas-sekolah',
    },
    {
        id: uniqueId(),
        title: 'Absensi',
        icon: IconCalendarTime,
        href: '/dashboard/admin-sekolah/absensi-siswa'
    },
    {
        id: uniqueId(),
        title: 'Scan QR-Code',
        icon: IconScan,
        href: '/dashboard/admin-sekolah/absensi',
    },
    {
        id: uniqueId(),
        title: 'Murid',
        icon: IconSchool,
        href: '/dashboard/admin-sekolah/siswa'
    },
    {
        id: uniqueId(),
        title: 'Murid Tidak di Sekolah',
        icon: IconUserOff,
        href: '/dashboard/admin-sekolah/siswa/nonaktif'
    },
    {
        id: uniqueId(),
        title: 'Wali Murid',
        icon: IconUsers,
        href: '/dashboard/admin-sekolah/wali-siswa'
    },
    {
        id: uniqueId(),
        title: 'Alumni',
        icon: IconUsersGroup,
        href: '/dashboard/admin-sekolah/alumni'
    },
    {
        id: uniqueId(),
        title: 'Pesan',
        icon: IconMessage,
        href: '#'
    },
    {
        id: uniqueId(),
        title: 'Pengumuman',
        icon: IconVolume,
        href: '/dashboard/admin-sekolah/pengumuman'
    },

    {
        navlabel: true,
        subheader: 'ABSENINAJA',
    },
    {
        id: uniqueId(),
        title: 'Manajemen Absensi',
        icon: IconQrcode,
        href: '',
        children: [
            {
                id: uniqueId(),
                title: 'Download Kartu Pelajar',
                icon: IconPhotoDown,
                href: '/dashboard/admin-sekolah/generate-student-card',
            },
            {
                id: uniqueId(),
                title: 'Pengaturan Jam',
                icon: IconClock,
                href: '/dashboard/admin-sekolah/pengaturan-jam',
            },
            {
                id: uniqueId(),
                title: 'Status Kehadiran',
                icon: IconMapPin,
                href: '/dashboard/admin-sekolah/status-kehadiran',
            },
        ],
    },
    {
        id: uniqueId(),
        title: 'Manajemen Perizinan',
        icon: IconLicense,
        href: '',
        children: [
            {
                id: uniqueId(),
                title: 'Pegawai',
                icon: IconUsers,
                href: '/dashboard/admin-sekolah/perizinan-pegawai',
            },
            {
                id: uniqueId(),
                title: 'Murid',
                icon: IconUsers,
                href: '/dashboard/admin-sekolah/perizinan-siswa',
            },
        ],
    },
    {
        id: uniqueId(),
        title: 'Manajemen Pegawai',
        icon: IconBriefcase,
        href: '',
        children: [
            {
                id: uniqueId(),
                title: 'Data Guru',
                icon: IconDatabase,
                href: '/dashboard/admin-sekolah/pegawai/guru',
            },
            {
                id: uniqueId(),
                title: 'Data Staff',
                icon: IconDatabase,
                href: '/dashboard/admin-sekolah/pegawai/staf',
            },
            {
                id: uniqueId(),
                title: 'Pegawai Nonaktif',
                icon: IconUserOff,
                href: '/dashboard/admin-sekolah/pegawai/nonaktif',
            },
            {
                id: uniqueId(),
                title: 'Perlu Pengganti',
                icon: IconUserOff,
                href: '/dashboard/admin-sekolah/pegawai/perlu-pengganti',
            },
            {
                id: uniqueId(),
                title: 'Kategori Pegawai',
                icon: IconCategory,
                href: '/dashboard/admin-sekolah/kategori-pegawai',
            },
            {
                id: uniqueId(),
                title: 'Pengaturan Presensi Pegawai',
                icon: IconFingerprint,
                href: '/dashboard/admin-sekolah/presensi-pegawai',
                // Tersembunyi saat sakelar presensi pegawai sekolah mati (menuSekolah.js).
                requiredFiturAktif: 'presensi_pegawai',
            },
        ],
    },
    {
        id: uniqueId(),
        title: 'Manajemen Prestasi',
        icon: IconTrophy,
        href: '',
        children: [
            {
                id: uniqueId(),
                title: 'Prestasi Institusi',
                icon: IconBuilding,
                href: '/dashboard/admin-sekolah/prestasi-institusi',
            },
            {
                id: uniqueId(),
                title: 'Prestasi Murid',
                icon: IconUsersGroup,
                href: '/dashboard/admin-sekolah/prestasi-siswa',
            },
        ],
    },
    {
        id: uniqueId(),
        title: 'Manajemen Ekskul',
        icon: IconBriefcase,
        href: '',
        children: [
            {
                id: uniqueId(),
                title: 'Daftar Ekstrakurikuler',
                icon: IconActivity,
                href: '/dashboard/admin-sekolah/ekskul',
            },
            {
                id: uniqueId(),
                title: 'Anggota Ekstrakurikuler',
                icon: IconUsersGroup,
                href: '/dashboard/admin-sekolah/anggota-ekskul',
            },
            {
                id: uniqueId(),
                title: 'Rekap Ekskul',
                icon: IconFileDownload,
                href: '/dashboard/admin-sekolah/ekskul/rekap',
            },
        ],
    },
    {
        id: uniqueId(),
        title: 'Manajemen Kelas',
        icon: IconBuilding,
        href: '',
        children: [
            {
                id: uniqueId(),
                title: 'Daftar Kelas',
                icon: IconBuildingArch,
                href: '/dashboard/admin-sekolah/kelas',
            },
            {
                id: uniqueId(),
                title: 'Wali Kelas',
                icon: IconUser,
                href: '/dashboard/admin-sekolah/wali-kelas',
            },
            {
                id: uniqueId(),
                title: 'Tingkat Kelas',
                icon: IconChartBar,
                href: '/dashboard/admin-sekolah/tingkat',
            },
        ],
    },
    {
        id: uniqueId(),
        title: 'Manajemen Jurusan',
        icon: IconBuilding,
        href: '',
        requiredFitur: 'jurusan_kompetensi',
        children: [
            {
                id: uniqueId(),
                title: 'Jurusan dan Kepala Jurusan',
                icon: IconBuildingArch,
                href: '/dashboard/admin-sekolah/jurusan',
            },
        ],
    },
    {
        id: uniqueId(),
        title: 'Manajemen Mapel',
        icon: IconBook2,
        href: '',
        children: [
            {
                id: uniqueId(),
                title: 'Data Mata Pelajaran',
                icon: IconBooks,
                href: '/dashboard/admin-sekolah/mata-pelajaran',
            },
            {
                id: uniqueId(),
                title: 'Guru Mata Pelajaran',
                icon: IconUser,
                href: '/dashboard/admin-sekolah/guru-mapel',
            },
        ],
    },
    {
        id: uniqueId(),
        title: 'Manajemen Jadwal',
        icon: IconFiles,
        href: '',
        children: [
            {
                id: uniqueId(),
                title: 'Jadwal Mata Pelajaran',
                icon: IconCalendar,
                href: '/dashboard/admin-sekolah/jadwal-mapel',
            },
            {
                id: uniqueId(),
                title: 'Jadwal Ekstrakurikuler',
                icon: IconCalendar,
                href: '/dashboard/admin-sekolah/jadwal-ekskul',
            },
            {
                id: uniqueId(),
                title: 'Jadwal Kelas',
                icon: IconCalendarEvent,
                href: '#',
            },
            {
                id: uniqueId(),
                title: 'Jadwal Ujian',
                icon: IconCalendarEvent,
                href: '#',
            },
            {
                id: uniqueId(),
                title: 'Pengaturan',
                icon: IconSettings,
                href: '',
                children: [
                    {
                        id: uniqueId(),
                        title: 'Hari',
                        icon: IconCalendarEvent,
                        href: '/dashboard/admin-sekolah/hari',
                    },
                    {
                        id: uniqueId(),
                        title: 'Waktu',
                        icon: IconClock,
                        href: '/dashboard/admin-sekolah/waktu',
                    },
                    {
                        id: uniqueId(),
                        title: 'Kategori Waktu',
                        icon: IconCategory2,
                        href: '/dashboard/admin-sekolah/kategori-waktu',
                    },
                ],
            },
        ],
        
    },
    {
        id: uniqueId(),
        title: 'Manajemen Notifikasi',
        icon: IconBell,
        href: '#',
        children: [
            {
                id: uniqueId(),
                title: 'Notifikasi WhatsApp',
                icon: IconBrandWhatsapp,
                href: '',
                fiturWhatsapp: true,
                children: [
                    {
                        id: uniqueId(),
                        title: 'Login WhatsApp',
                        icon: IconKey,
                        href: '/dashboard/admin-sekolah/whatsapp',
                    },
                    {
                        id: uniqueId(),
                        title: 'Template Pesan',
                        icon: IconTemplate,
                        href: '/dashboard/admin-sekolah/wa-template',
                    },
                    {
                        id: uniqueId(),
                        title: 'Kategori Template',
                        icon: IconCategory,
                        href: '/dashboard/admin-sekolah/kategori-template',
                    },
                    {
                        id: uniqueId(),
                        title: 'Broadcast Manual',
                        icon: IconBroadcast,
                        href: '#',
                    },
                    {
                        id: uniqueId(),
                        title: 'Broadcast Terjadwal',
                        icon: IconClock2,
                        href: '#',
                    },
                    {
                        id: uniqueId(),
                        title: 'Riwayat Pesan',
                        icon: IconClipboardText,
                        href: '#',
                    },
                ],
            },
            {
                id: uniqueId(),
                title: 'Notifikasi Aplikasi',
                icon: IconPhone,
                href: '',
                children: [
                    {
                        id: uniqueId(),
                        title: 'Template Notifikasi',
                        icon: IconTemplate,
                        href: '/dashboard/admin-sekolah/notifikasi-template',
                    },
                    {
                        id: uniqueId(),
                        title: 'Target Penerima',
                        icon: IconUser,
                        href: '#',
                    },
                    {
                        id: uniqueId(),
                        title: 'User Preferensi',
                        icon: IconCategory2,
                        href: '#',
                    },
                    {
                        id: uniqueId(),
                        title: 'Broadcast Manual',
                        icon: IconCalendarEvent,
                        href: '/#',
                    },
                    {
                        id: uniqueId(),
                        title: 'Broadcast Terjadwal',
                        icon: IconClock,
                        href: '#',
                    },
                    {
                        id: uniqueId(),
                        title: 'Log Pengiriman',
                        icon: IconCategory2,
                        href: '#',
                    },
                ],
            },
        ],
    },
    {
        id: uniqueId(),
        title: 'Manajemen Kartu',
        icon: IconCreditCard,
        href: '#',
        children: [
            {
                id: uniqueId(),
                title: 'Aktivasi Kartu',
                icon: IconPoint,
                href: '#',
            },
            {
                id: uniqueId(),
                title: 'Blokir Kartu',
                icon: IconPoint,
                href: '#',
            },
        ],
    },
    {
        id: uniqueId(),
        title: 'Manajemen Keuangan',
        icon: IconCoin,
        href: '#',
        children: [
            {
                id: uniqueId(),
                title: 'Keuangan',
                icon: IconCoin,
                href: '#',
                children: [
                    {
                        id: uniqueId(),
                        title: 'Tagihan SPP',
                        icon: IconPoint,
                        href: '#',
                    },
                    {
                        id: uniqueId(),
                        title: 'Tagihan Non-SPP',
                        icon: IconPoint,
                        href: '#',
                    },
                    {
                        id: uniqueId(),
                        title: 'Kategori Biaya',
                        icon: IconPoint,
                        href: '#',
                    },
                    {
                        id: uniqueId(),
                        title: 'Riwayat Pembayaran',
                        icon: IconPoint,
                        href: '#',
                    },
                    {
                        id: uniqueId(),
                        title: 'Bukti Pembyaran',
                        icon: IconPoint,
                        href: '#',
                    },
                ],
            },
            {
                id: uniqueId(),
                title: 'Dompet Digital',
                icon: IconWallet,
                href: '#',
                children: [
                    {
                        id: uniqueId(),
                        title: 'Saldo Murid',
                        icon: IconPoint,
                        href: '#',
                    },
                    {
                        id: uniqueId(),
                        title: 'Top-Up Saldo',
                        icon: IconPoint,
                        href: '#',
                    },
                    {
                        id: uniqueId(),
                        title: 'Limit Harian',
                        icon: IconPoint,
                        href: '#',
                    },
                    {
                        id: uniqueId(),
                        title: 'Transaksi Belanja',
                        icon: IconPoint,
                        href: '#',
                    },
                ],
            },
            {
                id: uniqueId(),
                title: 'Kantin Cashless',
                icon: IconToolsKitchen2,
                href: '#',
                children: [
                    {
                        id: uniqueId(),
                        title: 'Unit Kantin',
                        icon: IconPoint,
                        href: '/dashboard/admin-sekolah/kantin',
                    },
                    {
                        id: uniqueId(),
                        title: 'Dompet & Reset PIN',
                        icon: IconPoint,
                        href: '/dashboard/admin-sekolah/kantin/dompet',
                    },
                    {
                        id: uniqueId(),
                        title: 'Transaksi Kantin',
                        icon: IconPoint,
                        href: '/dashboard/admin-sekolah/kantin/transaksi',
                    },
                    {
                        id: uniqueId(),
                        title: 'Pencairan & Rekon',
                        icon: IconPoint,
                        href: '/dashboard/admin-sekolah/kantin/pencairan',
                    },
                ],
            },
        ],
    },
    {
        id: uniqueId(),
        title: 'Manajemen Pengguna',
        icon: IconUsers,
        href: '',
        children: [
            {
                id: uniqueId(),
                title: 'Administrator',
                icon: IconUser,
                href: '/dashboard/admin-sekolah/user-admin',
            },
            {
                id: uniqueId(),
                title: 'Guru',
                icon: IconUser,
                href: '/dashboard/admin-sekolah/user-guru',
            },
            {
                id: uniqueId(),
                title: 'Staf',
                icon: IconUser,
                href: '/dashboard/admin-sekolah/user-staf',
            },
            {
                id: uniqueId(),
                title: 'Murid',
                icon: IconUser,
                href: '/dashboard/admin-sekolah/user-siswa',
            },
            {
                id: uniqueId(),
                title: 'Wali Murid',
                icon: IconUser,
                href: '/dashboard/admin-sekolah/user-wali-siswa',
            },
            {
                id: uniqueId(),
                title: 'Penugasan Persona',
                icon: IconUser,
                href: '/dashboard/admin-sekolah/persona-penugasan',
            },
            {
                id: uniqueId(),
                title: 'Admin Kantin',
                icon: IconUser,
                href: '/dashboard/admin-sekolah/admin-kantin',
            },
        ],
    },
    {
        id: uniqueId(),
        title: 'Download',
        icon: IconDownload,
        href: '',
        children: [
            {
                id: uniqueId(),
                title: 'Data Murid',
                icon: IconFileDownload,
                href: '/dashboard/admin-sekolah/download/data-siswa-kelas',
            },
            {
                id: uniqueId(),
                title: 'Data Wali Murid',
                icon: IconFileDownload,
                href: '/dashboard/admin-sekolah/download/data-wali-siswa',
            },
            {
                id: uniqueId(),
                title: 'Rekapitulasi Absensi',
                icon: IconFileDownload,
                href: '#',
                children: [
                    {
                        id: uniqueId(),
                        title: 'Rekap Absensi Harian',
                        icon: IconFileDownload,
                        href: '/dashboard/admin-sekolah/rekap-absensi',
                    },
                    {
                        id: uniqueId(),
                        title: 'Rekap Absensi Ekskul',
                        icon: IconFileDownload,
                        href: '#',
                    },
                ],
            },
            
        ],
    },
    {
        id: uniqueId(),
        title: 'Agenda Akademik',
        icon: IconCalendarEvent,
        href: '/dashboard/admin-sekolah/agenda-akademik',
    },
    {
        id: uniqueId(),
        title: 'Laporan Kalender',
        icon: IconCalendarStats,
        href: '/dashboard/admin-sekolah/laporan-kalender',
    },
    {
        id: uniqueId(),
        title: 'Periode Akademik',
        icon: IconCalendarClock,
        href: '',
        children: [
            {
                id: uniqueId(),
                title: 'Tahun Ajaran',
                icon: IconCategory2,
                href: '/dashboard/admin-sekolah/tahun-ajaran',
            },
            {
                id: uniqueId(),
                title: 'Semester Ajaran',
                icon: IconCategory2,
                href: '/dashboard/admin-sekolah/semester-ajaran',
            },
        ],
    },

    {
        navlabel: true,
        subheader: 'Penerimaan Murid Baru',
    },
    {
        id: uniqueId(),
        title: 'Overview',
        icon: IconClipboardText,
        href: '/dashboard/admin-sekolah/ppdb-overview',
    },
    {
        id: uniqueId(),
        title: 'Perencanaan',
        icon: IconFiles,
        href: '#',
        children: [
            {
                id: uniqueId(),
                title: 'Periode',
                icon: IconPhotoDown,
                href: '/dashboard/admin-sekolah/ppdb-period',
            },
            {
                id: uniqueId(),
                title: 'Gelombang',
                icon: IconClock,
                href: '/dashboard/admin-sekolah/ppdb-gelombang',
            },
            {
                id: uniqueId(),
                title: 'Jalur Pendaftaran',
                icon: IconPhotoDown,
                href: '/dashboard/admin-sekolah/ppdb-jalur',
            },
            {
                id: uniqueId(),
                title: 'Jalur Per Gelombang',
                icon: IconPhotoDown,
                href: '/dashboard/admin-sekolah/ppdb-jalur-gelombang',
            },
            {
                id: uniqueId(),
                title: 'Tahapan',
                icon: IconFiles,
                href: '/dashboard/admin-sekolah/ppdb-tahapan',
            },
            {
                id: uniqueId(),
                title: 'Jadwal Tahapan',
                icon: IconFiles,
                href: '/dashboard/admin-sekolah/ppdb-jadwal-tahapan',
            },
                        {
                id: uniqueId(),
                title: 'Petugas',
                icon: IconPhotoDown,
                href: '/dashboard/admin-sekolah/ppdb-panitia',
            },
                        {
                id: uniqueId(),
                title: 'Komponen Tes',
                icon: IconFiles,
                href: '/dashboard/admin-sekolah/ppdb-test-component',
            },
            {
                id: uniqueId(),
                title: 'Persyaratan Tes',
                icon: IconFiles,
                href: '/dashboard/admin-sekolah/ppdb-persyaratan-tes',
            }, 
        ],
    },
     {
        id: uniqueId(),
        title: 'Pendaftaran',
        icon: IconFiles,
        href: '#',
        children: [
            {
                id: uniqueId(),
                title: 'Data Pendaftar',
                icon: IconUsers,
                href: '/dashboard/admin-sekolah/ppdb-pendaftar',
            },
            
            {
                id: uniqueId(),
                title: 'Verifikasi Berkas',
                icon: IconFiles,
                href: '/dashboard/admin-sekolah/ppdb-berkas',
            },
        ],
    },
    {
        id: uniqueId(),
        title: 'Pelaksanaan Tes',
        icon: IconFiles,
        href: '#',
        children: [
            {
                id: uniqueId(),
                title: 'Sesi dan Jadwal Tes',
                icon: IconFiles,
                href: '/dashboard/admin-sekolah/ppdb-sesi-jadwal',
            }, 
            {
                id: uniqueId(),
                title: 'Ruang',
                icon: IconFiles,
                href: '/dashboard/admin-sekolah/ppdb-room',
            },
            {
                id: uniqueId(),
                title: 'Penempatan Ruang',
                icon: IconFiles,
                href: '/dashboard/admin-sekolah/ppdb-sesi-room',
            },  
            {
                id: uniqueId(),
                title: 'Penugasan Pengawas',
                icon: IconFiles,
                href: '/dashboard/admin-sekolah/ppdb-proctors',
            }, 
            {
                id: uniqueId(),
                title: 'Penempatan Peserta',
                icon: IconFiles,
                href: '/dashboard/admin-sekolah/ppdb-peserta-tes',
            }, 
        ],
    },
    {
        id: uniqueId(),
        title: 'Penilaian',
        icon: IconFiles,
        href: '#',
        children: [
            {
                id: uniqueId(),
                title: 'Monitoring Penilaian',
                icon: IconFiles,
                href: '/dashboard/admin-sekolah/ppdb-nilai',
            }, 

            {
                id: uniqueId(),
                title: 'Input Nilai',
                icon: IconFiles,
                href: '/dashboard/admin-sekolah/ppdb-input-nilai',
            }, 
                        {
                id: uniqueId(),
                title: 'Rekap Nilai',
                icon: IconFiles,
                href: '#',
            }, 
        ],
    },
    {
        id: uniqueId(),
        title: 'Seleksi',
        icon: IconFiles,
        href: '#',
        children: [
            {
                id: uniqueId(),
                title: 'Ranking dan Simulasi',
                icon: IconFiles,
                href: '#',
            },
            {
                id: uniqueId(),
                title: 'Keputusan Seleksi',
                icon: IconFiles,
                href: '#',
            },
        ],
    },
    {
        id: uniqueId(),
        title: 'Publikasi',
        icon: IconFiles,
        href: '#',
        children: [
            {
                id: uniqueId(),
                title: 'Publish Hasil Seleksi',
                icon: IconFiles,
                href: '#',
            },
            {
                id: uniqueId(),
                title: 'Pengumuman Tahapan',
                icon: IconFiles,
                href: '#',
            },
        ],
    },
    {
        id: uniqueId(),
        title: 'Aktivasi dan Kelas',
        icon: IconFiles,
        href: '#',
        children: [
            {
                id: uniqueId(),
                title: 'Aktivasi Murid',
                icon: IconFiles,
                href: '#',
            },
            {
                id: uniqueId(),
                title: 'Penempatan Kelas',
                icon: IconFiles,
                href: '#',
            },
        ],
    },
    {
        id: uniqueId(),
        title: 'Laporan dan Audit',
        icon: IconFiles,
        href: '#',
        children: [
            {
                id: uniqueId(),
                title: 'Rekap Pendaftar',
                icon: IconFiles,
                href: '#',
            },
            {
                id: uniqueId(),
                title: 'Rekap Hasil Seleksi',
                icon: IconFiles,
                href: '#',
            },
            {
                id: uniqueId(),
                title: 'Rekap Daftar Ulang',
                icon: IconFiles,
                href: '#',
            },
            {
                id: uniqueId(),
                title: 'Rekap Pembayaran',
                icon: IconFiles,
                href: '#',
            },  
            {
                id: uniqueId(),
                title: 'Audit Log',
                icon: IconFiles,
                href: '#',
            },
        ],
    },
    
  ];
  
  export default MenuitemsAdminSekolah;
  