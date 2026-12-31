// Jawaban untuk anak lain (atau tanpa gema bila gema pasti ada) tidak pernah dipakai, di semua permintaan ber-`siswa_id`.
// Jalankan: node --test src/apps/wali/gemaAnak.test.js
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';

let m;
before(async () => {
  globalThis.__uji = {};
  m = await muatModulUji({
    direktori: 'src/apps/wali/guru/useDirektori.js',
    tugas: 'src/apps/wali/tugas/useTugasWali.js',
    anak: 'src/apps/wali/kehadiran/usePerAnak.js',
    mapel: 'src/apps/wali/kehadiran/KartuMapel.jsx',
    ujian: 'src/apps/wali/jadwal/dataUjianPiket.js',
  }, {
    tiruan: {
      'sesiMobile$': "export const useSesiMobile = () => ({ status: 'aktif', userId: 7 });",
      'apiMobile$': 'export default { get: (url, cfg) => globalThis.__uji.get(url, cfg) }; export const masukMobile = async () => {};',
    },
  });
});

/** Menjalankan hook dengan kueri tiruan; `jawab` isi jawaban server, `cache` isi data yang sudah tersimpan. */
const pakai = (hook, { jawab = {}, cache } = {}) => {
  const opsi = [];
  const kirim = [];
  globalThis.__uji = {
    useQuery: (o) => { opsi.push(o); return { data: cache }; },
    useQueries: (queries) => queries.map((o) => { opsi.push(o); return { data: cache }; }),
    get: async (url, cfg) => { kirim.push({ url, ...cfg }); return { data: jawab }; },
  };
  let hasil;
  renderDangkal(function Pakai() { hasil = hook(); return null; });
  return { hasil, kirim, ambil: () => opsi[0].queryFn() };
};

describe('direktori guru', () => {
  const jalan = (jawab, siswaId = 's1') => pakai(() => m.direktori.default({ siswaId, sekolahId: 8, aktif: true }), { jawab });

  it('gema siswa_id harus cocok bila siswa_id dikirim', async () => {
    await assert.rejects(jalan({ data: [] }).ambil, /bukan milik anak/);
    await assert.rejects(jalan({ siswa_id: 's2', data: [] }).ambil, /bukan milik anak/);
    assert.equal((await jalan({ siswa_id: 's1', data: [] }).ambil()).siswa_id, 's1');
    assert.deepEqual(await jalan({ data: [] }, null).ambil(), { data: [] });
  });
});

describe('tugas', () => {
  const dasar = (opsi, p = { ids: ['s1'], fitur: true, siap: true }) => pakai(() => m.tugas.useDaftarDasar(p), opsi);

  it('jawaban tanpa gema ditolak', async () => {
    await assert.rejects(dasar({ jawab: { data: [] } }).ambil, /bukan milik anak/);
  });

  it('cache bersama Beranda yang milik anak lain tidak ditampilkan', () => {
    const q = dasar({ cache: { siswa_id: 's2', data: [] } }).hasil.s1;
    assert.equal(q.data, undefined);
    assert.equal(q.isError, true);
    assert.equal(dasar({ cache: { siswa_id: 's1', data: [] } }).hasil.s1.data.siswa_id, 's1');
  });

  it('header pilih anak hanya menyertai siswa_id', async () => {
    const lama = dasar({ jawab: { data: [] } }, { ids: [''], fitur: false, siap: true });
    await lama.ambil();
    assert.equal(lama.kirim[0].headers, undefined);
    assert.equal(lama.kirim[0].params.siswa_id, undefined);
    const baru = dasar({ jawab: { siswa_id: 's1', data: [] } });
    await baru.ambil();
    assert.deepEqual(baru.kirim[0].headers, { 'X-Client-Features': 'wali-pilih-anak-v1' });
  });
});

describe('Kehadiran dan Jadwal', () => {
  it('gema siswa_id anak lain ditolak; server lama tanpa gema tetap diteruskan', async () => {
    const jalan = (jawab) => pakai(() => m.anak.useHistoryAnak('s1', { month: 12, year: 2026 }), { jawab });
    await assert.rejects(jalan({ siswa_id: 's2', siswa: { id: 's1' } }).ambil, /bukan milik anak/);
    assert.deepEqual(await jalan({ data: [] }).ambil(), { data: [] });
  });

  it('rincian mata pelajaran tanpa keterangan anak tidak ditampilkan sebagai milik anak terpilih', () => {
    const anak = { id: 's1', panggil: 'Raka' };
    const bulan = { year: 2026, month: 12 };
    const pohon = renderDangkal(m.mapel.default, { query: { data: {} }, bulan, anak }).render();
    const isi = cariSemua(pohon, (_el, n) => n === 'KeadaanPantau')[0].props.children({ global: [], mapel: [] });
    assert.match(teksPohon(renderDangkal(isi.type, isi.props).render()), /untuk Raka belum bisa ditampilkan/);
  });

  it('ujian dan piket menolak gema yang berbeda walau siswa.id cocok', () => {
    const jawab = { siswa: { id: 's1' }, siswa_id: 's2', ujian: [], per_hari: [], hari_anak: [] };
    assert.equal(m.ujian.ujianAnak(jawab, 's1', '2026-12-23'), null);
    assert.equal(m.ujian.piketAnak(jawab, 's1', '2026-12-23'), null);
    assert.ok(m.ujian.ujianAnak({ ...jawab, siswa_id: 's1' }, 's1', '2026-12-23'));
  });
});
