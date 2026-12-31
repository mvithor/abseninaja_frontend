import test from 'node:test';
import assert from 'node:assert/strict';
import { susunMenuAdminSekolah } from './menuAdmin.js';

test('menu fitur dan menu tanpa halaman disaring secara rekursif', () => {
  const menu = [{ title: 'Kelas dan jurusan', judulTanpaFitur: { fitur: 'jurusan', judul: 'Kelas' }, children: [
    { title: 'Kelas', href: '/kelas' },
    { title: 'Jurusan', href: '/jurusan', requiredFitur: 'jurusan' },
    { title: 'Belum ada', href: '#' },
  ] }, { title: 'Kosong', children: [{ title: 'Belum ada', href: '#' }] }];
  assert.deepEqual(susunMenuAdminSekolah(menu), [{ title: 'Kelas', judulTanpaFitur: { fitur: 'jurusan', judul: 'Kelas' }, children: [{ title: 'Kelas', href: '/kelas' }] }]);
  assert.deepEqual(susunMenuAdminSekolah(menu, { fiturEnabledMap: { jurusan: true } })[0].children.map((item) => item.title), ['Kelas', 'Jurusan']);
  assert.equal(menu[0].children.length, 3);
});
