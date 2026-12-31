// FIT-W butir 3 (C RINGAN 6): timer pesan ekspor profil kepala jurusan dibersihkan saat halaman dilepas, dan hasil ekspor
// yang tiba sesudah itu tidak menyentuh state. Komponen dijalankan dengan hook tiruan (renderDangkal); jam setTimeout ditiru.
import { readFileSync } from 'node:fs';
import { afterEach, before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, muatModulUji, renderDangkal } from '../../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({ halaman: 'src/views/apps/kepala-jurusan/profil-siswa/ProfilSiswaDetail.jsx' }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: { data: null } }) };',
      'profilSiswaExportApi$': 'export const exportProfilSiswaPdf = (...a) => globalThis.__ekspor(...a);',
      // Grafik apexcharts butuh `window`; isi halaman tidak relevan, hanya prop yang diterimanya.
      'Detail/ProfilSiswaDetailContent$': 'export default function ProfilSiswaDetailContent() { return null; }',
      'container/PageContainer$': 'export default function PageContainer() { return null; }',
    },
  });
});

const DATA = { header: { nama: 'Murid Uji' } };
let spyHapus;
let aksiEkspor;

beforeEach(() => {
  mock.timers.enable({ apis: ['setTimeout'] });
  spyHapus = mock.method(globalThis, 'clearTimeout');
  aksiEkspor = [];
  globalThis.__ekspor = () => new Promise((selesai, gagal) => aksiEkspor.push({ selesai, gagal }));
  globalThis.__uji = {
    params: { siswaId: '5' },
    useQuery: () => ({ data: DATA, isLoading: false, isError: false }),
  };
});
afterEach(() => { mock.restoreAll(); mock.timers.reset(); });

const isi = (layar) => cariNama(layar.render(), 'ProfilSiswaDetailContent');
const alerts = (layar) => cariNama(layar.render(), 'Alerts');
const tunggu = async () => { for (let i = 0; i < 5; i += 1) await Promise.resolve(); };

describe('timer pesan ekspor profil kepala jurusan', () => {
  it('kontrol positif: sukses menampilkan pesan lalu menghapusnya sesudah 2,5 detik; galat sesudah 4 detik', async () => {
    const layar = renderDangkal(m.halaman.default);
    isi(layar).props.onCetak();
    assert.equal(isi(layar).props.exporting, true);
    aksiEkspor[0].selesai();
    await tunggu();
    assert.equal(isi(layar).props.exporting, false);
    assert.match(alerts(layar).props.success, /berhasil diunduh/);
    mock.timers.tick(2499);
    assert.match(alerts(layar).props.success, /berhasil diunduh/);
    mock.timers.tick(1);
    assert.equal(alerts(layar).props.success, '');

    isi(layar).props.onCetak();
    aksiEkspor[1].gagal(new Error('Gagal membuat dokumen.'));
    await tunggu();
    assert.equal(alerts(layar).props.error, 'Gagal membuat dokumen.');
    mock.timers.tick(3999);
    assert.equal(alerts(layar).props.error, 'Gagal membuat dokumen.');
    mock.timers.tick(1);
    assert.equal(alerts(layar).props.error, '');
    layar.bongkar();
  });

  it('halaman dilepas sebelum timer berbunyi: timer dibatalkan', async () => {
    const layar = renderDangkal(m.halaman.default);
    isi(layar).props.onCetak();
    aksiEkspor[0].selesai();
    await tunggu();
    const sebelum = spyHapus.mock.callCount();
    layar.bongkar();
    assert.ok(spyHapus.mock.callCount() > sebelum, 'cleanup memanggil clearTimeout untuk timer yang masih menunggu');
  });

  it('ekspor selesai atau gagal sesudah halaman dilepas: tidak ada state diubah dan tidak ada timer baru', async () => {
    const layar = renderDangkal(m.halaman.default);
    isi(layar).props.onCetak();
    isi(layar).props.onCetak(); // klik ganda diabaikan selama mengekspor
    assert.equal(aksiEkspor.length, 1);
    layar.bongkar();
    aksiEkspor[0].selesai();
    await tunggu();
    // State terakhir (sedang mengekspor, tanpa pesan) tidak disentuh hasil yang terlambat.
    assert.equal(isi(layar).props.exporting, true);
    assert.equal(alerts(layar).props.success, '');
    mock.timers.tick(10000);
    assert.equal(alerts(layar).props.success, '');

    const layar2 = renderDangkal(m.halaman.default);
    isi(layar2).props.onCetak();
    layar2.bongkar();
    aksiEkspor[1].gagal(new Error('terlambat'));
    await tunggu();
    assert.equal(isi(layar2).props.exporting, true);
    assert.equal(alerts(layar2).props.error, '');
  });

  it('pesan baru mengganti timer lama (satu timer aktif): klik kedua sebelum timer pertama berbunyi', async () => {
    const layar = renderDangkal(m.halaman.default);
    isi(layar).props.onCetak();
    aksiEkspor[0].selesai();
    await tunggu();
    mock.timers.tick(1000);
    isi(layar).props.onCetak();
    aksiEkspor[1].selesai();
    await tunggu();
    // Timer pertama sudah dibatalkan; pesan kedua bertahan penuh 2,5 detik sejak munculnya.
    mock.timers.tick(1600);
    assert.match(alerts(layar).props.success, /berhasil diunduh/);
    mock.timers.tick(900);
    assert.equal(alerts(layar).props.success, '');
    layar.bongkar();
  });
});

describe('aksi Tindak Lanjut guru pada profil', () => {
  it('halaman tidak lagi meneruskan penangan yang hanya mencatat ke konsol, dan sumbernya tanpa console.log', () => {
    const layar = renderDangkal(m.halaman.default);
    assert.equal(isi(layar).props.onTindakLanjutGuru, undefined);
    layar.bongkar();
    for (const rel of [
      './ProfilSiswaDetail.jsx',
      '../../../../components/dashboard-kepala-jurusan/detail/TindakLanjutGuruCard.jsx',
      '../../../../apps/kepala-jurusan/profil-siswa/Detail/ProfilSiswaDetailContent.jsx',
    ]) {
      assert.doesNotMatch(readFileSync(new URL(rel, import.meta.url), 'utf8'), /console\.log/, rel);
    }
  });

  it('judul halaman tanpa em dash dan teks galat memakai "murid"', () => {
    const layar = renderDangkal(m.halaman.default);
    const pc = cariNama(layar.render(), 'PageContainer');
    assert.equal(pc.props.title, 'Profil Murid Uji');
    layar.bongkar();
    globalThis.__uji.useQuery = () => ({ data: null, isLoading: false, isError: true });
    const galat = renderDangkal(m.halaman.default).render();
    assert.match(JSON.stringify(galat.props.children.props.children), /profil murid, atau murid tidak ditemukan/);
  });
});
