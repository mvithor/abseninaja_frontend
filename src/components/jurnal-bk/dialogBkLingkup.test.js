// Dialog BK dengan `initialData` privat dan pemasangan ulang tampilan per lingkup (SES-W putaran 3, butir 5).
// QueryObserver NYATA; dialog dirender dangkal dengan hook tiruan.
import { readFileSync } from 'node:fs';
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { cariNama, muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({
    dialog: 'src/components/jurnal-bk/PenangananDetailDialog.jsx',
    generasi: 'src/hooks/useGenerasiSesi.js',
    cache: 'src/utils/cacheSesi.js',
  }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__klien.get(...a) };',
      'AksesRahasiaPanel$': 'export default function AksesRahasiaPanel() { return null; }',
    },
  });
});

const jeda = (ms = 10) => new Promise((r) => { setTimeout(r, ms); });
const entri = (nama) => ({
  id: 9, judul: 'Layanan', tanggal: '2026-12-01', jam_mulai: '08:00', status: { kode: 'selesai' }, jenis_layanan: { label: 'Konseling' }, kategori: { label: 'Pribadi' },
  siswa: [{ nama, kelas: { nama: 'X IPA 1' }, nis: '123' }], bk: { nama: 'Guru BK' },
});

let qc;
let pengamat;
let panggilan;
let tahan;
let onClose;

beforeEach(() => {
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  pengamat = new Map();
  panggilan = 0;
  tahan = null;
  onClose = 0;
  globalThis.__klien = {
    get: async () => { panggilan += 1; if (tahan) await tahan; return { data: { data: entri('Murid Baru Dari Server') } }; },
  };
  // useQuery dengan QueryObserver nyata per kunci.
  globalThis.__uji = {
    queryClient: qc,
    useQuery: (opsi) => {
      const kunci = JSON.stringify(opsi.queryKey);
      if (!pengamat.has(kunci)) {
        const p = new QueryObserver(qc, { ...opsi, gcTime: 300 });
        p.subscribe(() => {});
        pengamat.set(kunci, p);
      }
      return pengamat.get(kunci).getCurrentResult();
    },
  };
});
afterEach(() => { pengamat.forEach((p) => p.destroy()); qc.clear(); });

const render = (layar) => JSON.stringify(layar.render());

describe('PenangananDetailDialog: lingkup berganti selagi dialog terbuka', () => {
  it('kontrol: dialog terbuka hanya menampilkan jawaban server dan kunci cache memuat generasi lingkup', async () => {
    const layar = renderDangkal(m.dialog.default, { entri: entri('Murid Lama'), timezone: 'Asia/Jakarta', onClose: () => { onClose += 1; } });
    const pohon = layar.render();
    assert.equal(cariNama(pohon, 'Dialog').props.open, true);
    assert.doesNotMatch(JSON.stringify(pohon), /Murid Lama|Layanan/);
    const kunci = JSON.parse([...pengamat.keys()][0]);
    assert.deepEqual(kunci.slice(0, 3), ['bk-jurnal-detail', 9, m.cache.ambilGenerasiSesi()]);
    assert.equal(kunci.length, 4, 'kunci juga memuat nomor pembukaan');
    await jeda(15);
    assert.match(render(layar), /Murid Baru Dari Server/);
    layar.bongkar();
  });

  it('lingkup berganti dan cache privat dibersihkan (reset aktif): nama lama tidak tampil selama GET baru ditahan, dialog menutup', async () => {
    let lepas;
    const props = { entri: entri('Murid Lama'), timezone: 'Asia/Jakarta', onClose: () => { onClose += 1; } };
    const layar = renderDangkal(m.dialog.default, props);
    layar.render();
    await jeda(15);
    const sebelum = panggilan;
    tahan = new Promise((r) => { lepas = r; });
    // Lingkup berganti: generasi naik dan cache privat direset (pengamat aktif diambil ulang, responsnya ditahan).
    m.cache.naikkanGenerasiSesi();
    m.cache.bersihkanCachePrivat(qc, { muatUlangAktif: true });
    const keluaran = render(layar);
    assert.doesNotMatch(keluaran, /Murid Lama/, 'nama lama tidak dirender');
    assert.equal(cariNama(layar.render(), 'Dialog').props.open, false);
    assert.equal(onClose, 1, 'dialog diminta menutup');
    lepas();
    await jeda(20);
    assert.doesNotMatch(render(layar), /Murid Lama/);
    assert.ok(panggilan >= sebelum);
    layar.bongkar();
  });

  it('dibuka lagi sesudah lingkup berganti: kunci baru, menunggu jawaban server, entri lama tidak muncul', async () => {
    const layar = renderDangkal(m.dialog.default, { entri: entri('Murid Lama'), timezone: 'Asia/Jakarta', onClose: () => {} });
    layar.render();
    await jeda(15);
    m.cache.naikkanGenerasiSesi();
    m.cache.bersihkanCachePrivat(qc, { muatUlangAktif: true });
    layar.render({ entri: null, timezone: 'Asia/Jakarta', onClose: () => {} });
    let lepas;
    tahan = new Promise((r) => { lepas = r; });
    const keluaran = JSON.stringify(layar.render({ entri: entri('Murid Sekolah Baru'), timezone: 'Asia/Jakarta', onClose: () => {} }));
    assert.doesNotMatch(keluaran, /Murid Lama|Murid Sekolah Baru|Murid Baru Dari Server/);
    lepas();
    await jeda(20);
    const sesudah = render(layar);
    assert.match(sesudah, /Murid Baru Dari Server/);
    assert.doesNotMatch(sesudah, /Murid Lama/);
    const kunciGenerasi = [...pengamat.keys()].map((k) => JSON.parse(k)).filter((k) => k[1] === 9).map((k) => k[2]);
    assert.equal(new Set(kunciGenerasi).size, 2, 'dua kunci: generasi lama dan baru');
    layar.bongkar();
  });

  it('observer dengan initialData privat memunculkan lagi data awal sesudah reset (karakterisasi) sehingga tampilan dilepas lewat generasi', async () => {
    const p = new QueryObserver(qc, { queryKey: ['x', 1], queryFn: () => new Promise(() => {}), initialData: entri('Murid Lama'), gcTime: 300 });
    p.subscribe(() => {});
    assert.equal(p.getCurrentResult().data.siswa[0].nama, 'Murid Lama');
    m.cache.bersihkanCachePrivat(qc, { muatUlangAktif: true });
    await jeda(10);
    assert.equal(p.getCurrentResult().data?.siswa?.[0]?.nama, 'Murid Lama', 'reset mengembalikan initialData: inilah alasan dialog dilepas lewat generasi');
    p.destroy();
  });
});

describe('useGenerasiSesi dan pemasangan ulang halaman', () => {
  it('useGenerasiSesi mengikuti generasi sesi', () => {
    globalThis.__uji = { queryClient: qc };
    const layar = renderDangkal(() => { globalThis.__g = m.generasi.default(); return null; }, {});
    const awal = globalThis.__g;
    assert.equal(awal, m.cache.ambilGenerasiSesi());
    m.cache.naikkanGenerasiSesi();
    layar.render();
    assert.equal(globalThis.__g, awal + 1);
    layar.bongkar();
  });

  it('FullLayout membungkus Outlet dengan key generasi sesi (halaman dipasang ulang saat lingkup berganti)', () => {
    const sumber = readFileSync(new URL('../../layouts/full/FullLayout.jsx', import.meta.url), 'utf8');
    assert.match(sumber, /const generasiSesi = useGenerasiSesi\(\);/);
    assert.match(sumber, /<Fragment key=\{generasiSesi\}>\s*<Outlet \/>\s*<\/Fragment>/);
  });
});
