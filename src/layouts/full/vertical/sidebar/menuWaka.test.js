// Menu Waka: butir layar Admin Sekolah hanya tampil bila server mendukung dan layarnya sudah dibuka.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { muatModulUji } from '../../../../utils/ujiKomponen.js';
import { AKSES_WAKA } from '../../../../portals/aksesLayar.js';
import { saringMenuWaka, susunMenuPortal } from './menuSekolah.js';

let menu;
before(async () => {
  const m = await muatModulUji({ waka: 'src/layouts/full/vertical/sidebar/MenuItemsWakaKurikulum.jsx' });
  menu = m.waka.default;
});

const SEMUA = Object.keys(AKSES_WAKA);
const rata = (daftar) => daftar.flatMap((item) => [item, ...rata(item.children ?? [])]);
const judul = (daftar) => rata(daftar).map((item) => item.title ?? item.subheader).filter(Boolean);
const JUDUL_LAMA = [
  'Dashboard Waka Kurikulum', 'Dashboard', 'Perangkat Ajar', 'Daftar Guru', 'Permintaan Buka Kunci', 'Tenggat',
  'Beban Mengajar', 'Cakupan TP', 'Laporan Kalender', 'Arsip',
];

describe('menu Waka', () => {
  it('menu memuat tepat satu butir per layar, dengan alamat di portal Waka', () => {
    const butir = rata(menu).filter((item) => item.layarWaka);
    // 'semester-ajaran' menyatu ke butir 'tahun-ajaran' ("Tahun Ajaran dan Semester"), jadi tanpa butir sendiri.
    assert.deepEqual(butir.map((item) => item.layarWaka).sort(), SEMUA.filter((kunci) => kunci !== 'semester-ajaran').sort());
    assert.equal(butir.find((item) => item.layarWaka === 'tahun-ajaran').title, 'Tahun Ajaran dan Semester');
    for (const item of butir) assert.equal(item.href, `/dashboard/waka-kurikulum/${item.layarWaka}`);
  });

  it('server belum mendukung atau belum diketahui: persis menu lama', () => {
    assert.deepEqual(judul(saringMenuWaka(menu)), JUDUL_LAMA);
    assert.deepEqual(judul(saringMenuWaka(menu, { didukung: false, siap: SEMUA })), JUDUL_LAMA);
    assert.deepEqual(judul(susunMenuPortal('waka-kurikulum', menu)), JUDUL_LAMA);
  });

  it('hanya layar yang sudah dibuka yang tampil; kelompok dan induk kosong dibuang', () => {
    const hasil = saringMenuWaka(menu, { didukung: true, siap: ['waktu', 'kelas'] });
    assert.deepEqual(judul(hasil), [
      ...JUDUL_LAMA, 'Penyusunan Jadwal', 'Jam Pelajaran', 'Data Sekolah', 'Kelas dan Jurusan', 'Kelas',
    ]);
  });

  it('jurusan hanya tampil bila fiturnya aktif', () => {
    const tanpa = judul(saringMenuWaka(menu, { didukung: true, siap: SEMUA }));
    const dengan = judul(saringMenuWaka(menu, { didukung: true, siap: SEMUA, jurusan: true }));
    assert.equal(tanpa.includes('Jurusan'), false);
    assert.equal(dengan.includes('Jurusan'), true);
    assert.equal(dengan.length, tanpa.length + 1);
  });
});
