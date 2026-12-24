// Aturan pencarian: pengelompokan, batas tiga, debounce, jumlah permintaan, dan galat per sumber.
import { readFileSync } from 'node:fs';
import { before, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';
import { BATAS_PER_GRUP, JEDA_MS, geser, menuDatar, opsiSumber, susunHasil } from './pencarian.js';

const orang = (awalan, n) => Array.from({ length: n }, (_, i) => ({
  id: `${awalan}-${i}`, nip: `19${i}`, nis: `77${i}`, User: { name: `Budi ${awalan} ${i}` }, Kelas: { nama_kelas: 'VII A' },
}));
const kelas = (n) => Array.from({ length: n }, (_, i) => ({ id: `k${i}`, nama_kelas: `Budi ${i}` }));
const siap = (data) => ({ data, isError: false });
const galat = { data: undefined, isError: true };
const MENU = menuDatar([
  { subheader: 'X' },
  { id: '1', title: 'Murid', href: '/dashboard/admin-sekolah/siswa' },
  { id: '2', title: 'Jadwal Kelas', href: '#' },
  { id: '3', title: 'Manajemen', href: '', children: [1, 2, 3, 4].map((n) => ({ id: `3${n}`, title: `Budidaya ${n}`, href: `/dashboard/admin-sekolah/b${n}` })) },
  { id: '4', title: 'Budi kosong', href: '/#' },
]);
const lengkap = () => ({ murid: siap(orang('m', 9)), guru: siap(orang('g', 9)), staf: siap(orang('s', 9)), kelas: siap(kelas(9)) });
const hasilUntuk = (kata, sumber = lengkap(), kataTertunda = kata) => susunHasil({ kata, kataTertunda, menu: MENU, sumber });

describe('susunHasil', () => {
  it('empat grup berurutan, paling banyak tiga per grup, tujuan benar', () => {
    const { grup, datar } = hasilUntuk('budi');
    assert.deepEqual(grup.map((g) => g.label), ['Murid', 'Guru dan pegawai', 'Kelas', 'Menu']);
    for (const g of grup) assert.equal(g.item.length, BATAS_PER_GRUP, g.label);
    assert.equal(datar.length, 12);
    assert.deepEqual(grup.map((g) => g.item[0].href), [
      '/dashboard/admin-sekolah/siswa/edit/m-0', '/dashboard/admin-sekolah/pegawai/guru/edit/g-0',
      '/dashboard/admin-sekolah/kelas/detail/k0', '/dashboard/admin-sekolah/b1',
    ]);
    assert.equal(grup[0].item[0].keterangan, 'VII A, NISN 770');
    const staf = hasilUntuk('budi s 4').grup.find((g) => g.kunci === 'pegawai').item[0];
    assert.equal(staf.href, '/dashboard/admin-sekolah/pegawai/staf/edit/s-4');
    assert.equal(staf.keterangan, 'Staf, NIP 194');
  });

  it('menu tanpa rute atau berujung pagar tidak ikut; jejak induk menjadi keterangan', () => {
    assert.ok(!MENU.some((i) => i.href === '#' || i.href.includes('#')));
    assert.equal(MENU.find((i) => i.judul === 'Budidaya 1').keterangan, 'Manajemen');
  });

  it('kata kosong: tanpa hasil; satu huruf: hanya menu', () => {
    assert.deepEqual(hasilUntuk('   ').datar, []);
    assert.deepEqual(hasilUntuk('b').grup.map((g) => g.label), ['Menu']);
  });

  it('galat satu sumber tidak menghilangkan hasil sumber lain', () => {
    const { grup } = hasilUntuk('budi', { ...lengkap(), murid: galat, guru: galat });
    assert.deepEqual(grup.map((g) => g.label), ['Murid', 'Guru dan pegawai', 'Kelas', 'Menu']);
    assert.deepEqual(grup[0].item, []);
    assert.deepEqual(grup[0].galat, ['Daftar murid gagal dimuat.']);
    assert.deepEqual(grup[1].galat, ['Daftar guru gagal dimuat.']);
    assert.equal(grup[1].item.length, 3, 'staf tetap tampil');
    assert.ok(grup[1].item.every((i) => i.id.startsWith('staf:')));
    assert.equal(grup[2].item.length, 3);
  });

  it('hasil murid untuk kata lama tidak ditampilkan selama kata masih ditunda', () => {
    const hasil = hasilUntuk('budi', lengkap(), 'bud');
    assert.equal(hasil.memuat, true);
    assert.ok(!hasil.grup.some((g) => g.kunci === 'murid'));
    assert.equal(hasil.grup.find((g) => g.kunci === 'kelas').item.length, 3);
  });

  it('panah melingkar', () => {
    assert.equal(geser(0, -1, 4), 3);
    assert.equal(geser(3, 1, 4), 0);
    assert.equal(geser(0, 1, 0), 0);
  });
});

describe('permintaan jaringan (tanpa N+1)', () => {
  it('satu permintaan per sumber per kata; daftar penuh sekali; jumlah hasil tidak menambah permintaan', async () => {
    const permintaan = [];
    const klien = {
      get: async (jalur) => {
        permintaan.push(jalur);
        return { data: { data: orang('x', jalur.includes('/siswa') ? 3 : 500) } };
      },
    };
    const qc = new QueryClient();
    const pengamat = {};
    const lepas = [];
    const cari = async (kata) => {
      for (const [nama, opsi] of Object.entries(opsiSumber(klien, kata))) {
        if (!pengamat[nama]) {
          pengamat[nama] = new QueryObserver(qc, opsi);
          lepas.push(pengamat[nama].subscribe(() => {}));
        } else pengamat[nama].setOptions(opsi);
      }
      while (qc.isFetching()) await new Promise((r) => globalThis.setImmediate(r));
    };
    await cari('');
    await cari('b');
    assert.deepEqual(permintaan, [], 'di bawah dua huruf tidak ada permintaan');
    await cari('bu');
    assert.deepEqual([...permintaan].sort(), [
      '/api/v1/admin-sekolah/guru', '/api/v1/admin-sekolah/kelas',
      '/api/v1/admin-sekolah/siswa?page=1&limit=3&q=bu', '/api/v1/admin-sekolah/staf',
    ]);
    permintaan.length = 0;
    await cari('Budi  ');
    await cari('budi');
    assert.deepEqual(permintaan, ['/api/v1/admin-sekolah/siswa?page=1&limit=3&q=budi']);
    lepas.forEach((fn) => fn());
    qc.clear();
  });

  it('galat tidak diulang otomatis', () => {
    for (const opsi of Object.values(opsiSumber({ get: async () => {} }, 'budi'))) {
      assert.equal(opsi.retry, false);
      assert.equal(opsi.refetchOnWindowFocus, false);
    }
  });

  it('endpoint yang dipakai sama dengan yang dipakai layar daftar', () => {
    const baca = (rel) => readFileSync(new URL(`../../views/apps/admin-sekolah/${rel}`, import.meta.url), 'utf8');
    assert.match(baca('data-siswa/SiswaList.jsx'), /\/api\/v1\/admin-sekolah\/siswa\?/);
    assert.match(baca('data-guru/PegawaiGuruList.jsx'), /get\('\/api\/v1\/admin-sekolah\/guru'\)/);
    assert.match(baca('data-staf/PegawaiStafList.jsx'), /get\('\/api\/v1\/admin-sekolah\/staf'\)/);
    // Daftar kelas memakai kueri bersama Data Sekolah: layarnya harus memakai opsi itu, dan opsinya meminta jalur ini.
    assert.match(baca('kelas/KelasList.jsx'), /useQuery\(opsiKelas\)/);
    const kueri = readFileSync(new URL('../../apps/admin-sekolah/data-sekolah/kueri.js', import.meta.url), 'utf8');
    assert.match(kueri, /queryKey: \['kelas'\],\s*queryFn: \(\) => ambil\('\/api\/v1\/admin-sekolah\/kelas',/);
  });

  it('tidak menyimpan data pribadi di penyimpanan peramban', () => {
    for (const berkas of ['pencarian.js', 'useSumberPencarian.js', 'PencarianAdmin.jsx']) {
      assert.doesNotMatch(readFileSync(new URL(berkas, import.meta.url), 'utf8'), /(localStorage|sessionStorage)(\.\w|\[)|indexedDB\.\w/, berkas);
    }
  });
});

describe('useSumberPencarian: debounce', () => {
  let hook;
  before(async () => {
    const mod = await muatModulUji({ sumber: 'src/layouts/admin-sekolah/useSumberPencarian.js' }, {
      tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: {} }) };' },
    });
    hook = mod.sumber.default;
  });

  it(`mengetik cepat hanya memakai kata terakhir sesudah ${JEDA_MS} ms`, () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
      const kunci = new Set();
      globalThis.__uji = { useQuery: (opsi) => { if (opsi.enabled && opsi.queryKey[0] === 'siswa-paged') kunci.add(opsi.queryKey[2]); return {}; } };
      let kata = '';
      const layar = renderDangkal(() => { hook(kata); return null; });
      for (const teks of ['b', 'bu', 'bud', 'budi']) {
        kata = teks;
        layar.render();
        mock.timers.tick(JEDA_MS - 1);
        layar.render();
      }
      assert.deepEqual([...kunci], []);
      mock.timers.tick(1);
      layar.render();
      assert.deepEqual([...kunci], ['budi']);
    } finally {
      mock.timers.reset();
    }
  });
});
