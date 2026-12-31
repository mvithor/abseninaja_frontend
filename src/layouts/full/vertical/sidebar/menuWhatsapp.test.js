import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HREF_MENU_WHATSAPP, TAMPILKAN_MENU_WHATSAPP, saringMenuWhatsapp, susunMenuAdminSekolah,
} from './menuWhatsapp.js';

const CONTOH_MENU = [
  { id: '1', title: 'Dashboard', href: '/dashboard/admin-sekolah' },
  {
    id: '2',
    title: 'Manajemen Notifikasi',
    href: '#',
    children: [
      {
        id: '2a',
        title: 'Notifikasi WhatsApp',
        fiturWhatsapp: true,
        children: [
          { id: '2a1', title: 'Login WhatsApp', href: '/dashboard/admin-sekolah/whatsapp' },
          { id: '2a2', title: 'Template Pesan', href: '/dashboard/admin-sekolah/wa-template' },
          { id: '2a3', title: 'Kategori Template', href: '/dashboard/admin-sekolah/kategori-template' },
        ],
      },
      {
        id: '2b',
        title: 'Notifikasi Aplikasi',
        children: [
          { id: '2b1', title: 'Template Notifikasi', href: '/dashboard/admin-sekolah/notifikasi-template' },
        ],
      },
    ],
  },
];

test('saringMenuWhatsapp menyembunyikan cabang WhatsApp saat nonaktif dan mempertahankan Notifikasi Aplikasi', () => {
  const tersaring = saringMenuWhatsapp(CONTOH_MENU, { sembunyikanWhatsapp: true });
  assert.equal(tersaring.length, 2);
  const notif = tersaring.find((m) => m.title === 'Manajemen Notifikasi');
  assert.equal(notif.children.length, 1);
  assert.equal(notif.children[0].title, 'Notifikasi Aplikasi');
  assert.equal(notif.children[0].children[0].href, '/dashboard/admin-sekolah/notifikasi-template');
});

test('saringMenuWhatsapp mempertahankan seluruh menu saat WhatsApp aktif atau backend lama', () => {
  const utuh = saringMenuWhatsapp(CONTOH_MENU, { sembunyikanWhatsapp: false });
  assert.equal(utuh, CONTOH_MENU);
  assert.equal(utuh[1].children.length, 2);
});

const alamat = (menu) => menu.flatMap((i) => (i.children ? alamat(i.children) : [i.href]));

test('sakelar menu WhatsApp mati: tidak ada pintu masuk walau layanan aktif; rute lain tetap', () => {
  assert.equal(TAMPILKAN_MENU_WHATSAPP, false);
  const hasil = alamat(susunMenuAdminSekolah(CONTOH_MENU));
  assert.deepEqual(hasil, ['/dashboard/admin-sekolah', '/dashboard/admin-sekolah/notifikasi-template']);
});

test('sakelar menu WhatsApp nyala: menu kembali, dan tetap tersembunyi saat layanan nonaktif', () => {
  const nyala = alamat(susunMenuAdminSekolah(CONTOH_MENU, { tampilkanWhatsapp: true }));
  for (const href of HREF_MENU_WHATSAPP) assert.ok(nyala.includes(href), href);
  const nonaktif = alamat(susunMenuAdminSekolah(CONTOH_MENU, { tampilkanWhatsapp: true, whatsappNonaktif: true }));
  for (const href of HREF_MENU_WHATSAPP) assert.ok(!nonaktif.includes(href), href);
});
