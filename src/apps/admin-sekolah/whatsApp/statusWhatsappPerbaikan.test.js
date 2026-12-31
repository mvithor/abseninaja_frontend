import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { bolehPasangSocketWhatsapp, evaluasiStatusWhatsapp, keputusanRuteWhatsapp } from './statusWhatsapp.js';
import { susunMenuAdminSekolah } from '../../../layouts/full/vertical/sidebar/menuWhatsapp.js';
import { prosesKirimAktivasi } from '../../../views/authentication/authForms/aktivasi.js';

const baca = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

test('M6: socket hanya dipasang bila layanan pasti aktif', () => {
  assert.equal(bolehPasangSocketWhatsapp(evaluasiStatusWhatsapp({ isPending: true })), false);
  assert.equal(bolehPasangSocketWhatsapp(evaluasiStatusWhatsapp({ isError: true, error: { response: { status: 500 } } })), false);
  assert.equal(bolehPasangSocketWhatsapp(evaluasiStatusWhatsapp({ data: { aktif: false, data: [] } })), false);
  assert.equal(bolehPasangSocketWhatsapp(evaluasiStatusWhatsapp({ data: { data: [] } })), true);
  assert.equal(bolehPasangSocketWhatsapp({}), false);
});

test('M6 sambungan: efek socket WhatsApp dijaga bolehPasangSocketWhatsapp', () => {
  const layar = baca('../../../views/apps/admin-sekolah/whatsApp/WhatsAppList.jsx');
  assert.match(layar, /if \(!bolehPasangSocketWhatsapp\(\{ fiturAktif \}\)\) return undefined;\s*let dibatalkan = false;/);
});

test('A-L2: rute templat tertutup saat nonaktif, menunggu saat memuat, terbuka untuk backend lama', () => {
  assert.equal(keputusanRuteWhatsapp(evaluasiStatusWhatsapp({ data: { aktif: false, data: [] } })), 'tutup');
  assert.equal(keputusanRuteWhatsapp(evaluasiStatusWhatsapp({ isError: true, error: { response: { status: 503, data: { kode: 'WHATSAPP_NONAKTIF' } } } })), 'tutup');
  assert.equal(keputusanRuteWhatsapp(evaluasiStatusWhatsapp({ isPending: true })), 'tunggu');
  assert.equal(keputusanRuteWhatsapp(evaluasiStatusWhatsapp({ data: { data: [] } })), 'buka');
  assert.equal(keputusanRuteWhatsapp(evaluasiStatusWhatsapp({ isError: true, error: { response: { status: 500 } } })), 'buka');
  const router = baca('../../../routes/Router.jsx');
  for (const jalur of ['wa-template', 'wa-template/tambah-wa-template', 'wa-template/edit/:id', 'kategori-template', 'kategori-template/tambah-template', 'kategori-template/edit/:id']) {
    assert.match(router, new RegExp(`path: '${jalur.replace(/[/:]/g, (c) => `\\${c}`)}', element: <GerbangWhatsapp>`));
  }
});

test('M7: menu admin sekolah menyembunyikan WhatsApp saat nonaktif dan tetap menyaring fitur', () => {
  const menu = [
    { id: 1, title: 'WhatsApp', href: '/dashboard/admin-sekolah/whatsapp' },
    { id: 2, title: 'Jurusan', href: '/j', requiredFitur: 'jurusan_kompetensi' },
    { id: 3, title: 'Notifikasi Aplikasi', href: '/dashboard/admin-sekolah/notifikasi-template' },
  ];
  // `tampilkanWhatsapp`: jalur status layanan diperiksa dengan sakelar menu nyala (bawaannya mati, 29 Des).
  const susun = (opsi) => susunMenuAdminSekolah(menu, { tampilkanWhatsapp: true, ...opsi }).map((m) => m.id);
  assert.deepEqual(susun({ fiturEnabledMap: {}, whatsappNonaktif: true }), [3]);
  assert.deepEqual(susun({ fiturEnabledMap: { jurusan_kompetensi: true }, whatsappNonaktif: false }), [1, 2, 3]);
});

test('M7 sambungan: sidebar memakai susunMenuAdminSekolah dengan status WhatsApp', () => {
  const sidebar = baca('../../../layouts/full/vertical/sidebar/SidebarItems.jsx');
  // Menu portal disusun lewat susunMenuPortal (menuSekolah.js); status WhatsApp dan fitur jurusan diteruskan ke sana
  // dan hasilnya dikembalikan ke sidebar.
  assert.match(sidebar, /susunMenuPortal\(portal\.key, MENU_BY_PORTAL\[portal\.key\] \|\| \[\], opsiMenu\)/);
  assert.match(sidebar, /getUserPortals\(user\)\.flatMap\(\(portal\) => \(\s*susunMenuPortal\(/);
  assert.match(sidebar, /fiturEnabledMap,\s*whatsappNonaktif,/);
  // Di cabang admin, hasil penyaringan WhatsApp dan fitur jurusan benar-benar dikembalikan.
  const menuSekolah = baca('../../../layouts/full/vertical/sidebar/menuSekolah.js');
  assert.match(menuSekolah, /return susunMenuSekolah\(susunMenuAdminSekolah\(menu, \{ fiturEnabledMap, whatsappNonaktif \}\), dataSekolah\);/);
  assert.match(sidebar, /const \{ fiturNonaktif: whatsappNonaktif \} = useStatusWhatsapp\(/);
});

test('M9: aktivasi tidak mengirim tanpa pemeriksaan sandi dan konfirmasi', () => {
  const kirim = [];
  const galat = [];
  const dasar = { userId: 4, token: 't', onKirim: (p) => kirim.push(p), onGalat: (g) => galat.push(g) };
  assert.equal(prosesKirimAktivasi({ ...dasar, password: 'pendek1', confPassword: 'pendek1' }).terkirim, false);
  assert.equal(prosesKirimAktivasi({ ...dasar, password: 'abcdefgh', confPassword: 'abcdefgh' }).alasan, 'sandi_tidak_valid');
  assert.equal(prosesKirimAktivasi({ ...dasar, password: 'abcd1234', confPassword: 'abcd1235' }).alasan, 'konfirmasi_berbeda');
  assert.equal(prosesKirimAktivasi({ ...dasar, password: 'abcd1234', confPassword: 'abcd1234', isPending: true }).alasan, 'terkunci');
  assert.equal(kirim.length, 0);
  assert.equal(galat.length, 3);
  assert.equal(prosesKirimAktivasi({ ...dasar, password: 'abcd1234', confPassword: 'abcd1234' }).terkirim, true);
  assert.deepEqual(kirim, [{ userId: 4, password: 'abcd1234', token: 't' }]);
});

test('M9 sambungan: form aktivasi mengirim lewat prosesKirimAktivasi', () => {
  const form = baca('../../../views/authentication/authForms/FormAktivasi.jsx');
  // Sesudah selesai, variabel mutasi (token dan sandi) di-reset lewat onSettled pada panggilan yang sama (FIT-W butir 4).
  assert.match(form, /prosesKirimAktivasi\(\{[\s\S]*onKirim: \(payload\) => mutation\.mutate\(payload, \{ onSettled: \(\) => mutation\.reset\(\) \}\),/);
  assert.equal((form.match(/mutation\.mutate\(/g) || []).length, 1);
});
