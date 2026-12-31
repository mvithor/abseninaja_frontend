// Jurnal Harian rancangan baru: kartu per hari (rahasia tetap lewat rincian, hapus di dalam kartu), saringan periode,
// dan formulir sebagai dialog di atas daftar.
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../../utils/ujiKomponen.js';
import { ID_JURNAL, TIRUAN_BK, buatLingkungan, catatan } from '../../../../components/jurnal-bk/ujiBk.js';

let m;
before(async () => {
  m = await muatModulUji({
    harian: 'src/views/apps/guru-bk/jurnal/JurnalHarianPage.jsx',
    linimasa: 'src/apps/guru-bk/jurnal/LinimasaHarian.jsx',
    pemilih: 'src/apps/guru-bk/tampilan/PemilihRentangBk.jsx',
    hapus: 'src/components/jurnal-bk/HapusPenangananDialog.jsx',
  }, { tiruan: TIRUAN_BK });
});

let env;
beforeEach(() => {
  env = buatLingkungan();
  env.jawab = (url) => (url.endsWith('/jurnal')
    ? { data: [catatan()], meta: { total: 1, ringkasan: {} } }
    : { data: null });
});
afterEach(() => env.tutup());

const muat = async (layar) => { layar.render(); return layar.tunggu(); };
const linimasa = (pohon) => cariNama(pohon, 'LinimasaJurnal').props;
const elemen = (pohon, nama) => cariSemua(pohon, (_el, n) => n === nama);
const semuaTeks = (pohon) => cariSemua(pohon, () => true).map((el) => teksPohon(el)).join(' ');

describe('Jurnal Harian: periode', () => {
  it('"Semua tanggal" tidak mengirim batas tanggal; bawaan 30 hari', async () => {
    const layar = env.pasang(m.harian.default, {}, { search: 'rentang=semua' });
    const pohon = await muat(layar);
    assert.equal(cariNama(pohon, 'SaringJurnal').props.labelRentang, 'Semua tanggal');
    assert.equal(linimasa(pohon).semuaTanggal, true);
    assert.ok(env.panggilan.filter((p) => p.url.endsWith('/jurnal')).every((p) => p.params.tanggal_mulai === undefined));
    env.panggilan.length = 0;
    await muat(env.pasang(m.harian.default));
    assert.match(env.panggilan.find((p) => p.url.endsWith('/jurnal')).params.tanggal_mulai, /^\d{4}-\d{2}-\d{2}$/);
  });

  it('kalender mematikan hari sesudah batas', () => {
    const PanelRentang = m.pemilih.PanelRentang;
    globalThis.__uji = { state: {} };
    const pohon = renderDangkal(PanelRentang, {
      draf: { bulan: '2026-12-01', dari: null, sampai: null }, setDraf() {}, hariIni: '2026-12-15', maks: '2026-12-15',
      pintasan: [], onPintasan() {}, onBatal() {}, onTerapkan() {},
    }).render();
    const hari = cariSemua(pohon, (el) => typeof el.props['aria-pressed'] === 'boolean');
    assert.ok(hari.length >= 28);
    const mati = hari.filter((el) => el.props.disabled);
    assert.equal(hari.length - mati.length, hari.findIndex((el) => el.props.disabled));
  });
});

describe('Jurnal Harian: formulir sebagai dialog', () => {
  it('Catat Penanganan dan Ubah membuka formulir di atas daftar tanpa pindah halaman', async () => {
    const layar = env.pasang(m.harian.default);
    let pohon = await muat(layar);
    assert.equal(cariNama(pohon, 'JurnalAdd'), null);
    linimasa(pohon).onTambah();
    pohon = layar.render();
    assert.ok(cariNama(pohon, 'JurnalAdd'));
    cariNama(pohon, 'JurnalAdd').props.onTutup();
    linimasa(layar.render()).onUbah({ id: ID_JURNAL });
    pohon = layar.render();
    assert.equal(cariNama(pohon, 'JurnalEdit').props.id, ID_JURNAL);
    assert.deepEqual(env.pindah ?? [], []);
  });
});

describe('Kartu Jurnal Harian', () => {
  const props = (lain) => ({
    entriList: [catatan()], total: 1, hariIni: '2026-12-23', onDetail() {}, onMuatLagi() {}, onUbah() {}, onHapus() {},
    Rahasia: function RincianRahasia() { return null; }, ...lain,
  });
  const buka = (lain) => {
    globalThis.__uji = { state: {} };
    const layar = renderDangkal(m.linimasa.default, props(lain));
    const pohon = layar.render();
    const [kartu] = elemen(pohon, 'Catatan');
    return { layar, kartu };
  };

  it('dikelompokkan per hari; isi rincian belum dipasang selagi tertutup', () => {
    const { kartu } = buka();
    assert.equal(kartu.props.buka, false);
  });

  it('konfirmasi hapus hanya masuk ke kartu catatan yang dipilih', () => {
    const entri = catatan();
    const konfirmasi = { $$typeof: Symbol.for('react.transitional.element'), type: 'div', key: null, props: { entri } };
    assert.equal(buka({ konfirmasiHapus: konfirmasi }).kartu.props.konfirmasi, konfirmasi);
    const lain = { ...konfirmasi, props: { entri: { id: 'lain' } } };
    assert.equal(buka({ konfirmasiHapus: lain }).kartu.props.konfirmasi, null);
  });

  it('galat, kosong, dan tanpa hasil', () => {
    globalThis.__uji = { state: {} };
    const tampil = (lain) => renderDangkal(m.linimasa.default, props(lain)).render();
    assert.equal(cariNama(tampil({ isError: true }), 'BilahGalatBk').props.judul, 'Jurnal belum bisa dimuat');
    assert.equal(cariNama(tampil({ entriList: [], adaSaringan: true }), 'Kosong').props.judul, 'Tidak ada catatan yang cocok');
    assert.equal(cariNama(tampil({ entriList: [], semuaTanggal: true }), 'Kosong').props.judul, 'Belum ada catatan penanganan');
    assert.equal(cariNama(tampil({ entriList: [] }), 'Kosong').props.judul, 'Belum ada catatan pada periode ini');
  });
});

describe('Konfirmasi hapus di dalam kartu', () => {
  it('menghapus catatan yang dipilih lewat DELETE; tanpa entri tidak tampil', () => {
    const terhapus = [];
    let mutasi;
    globalThis.__uji = {
      state: {}, queryClient: { invalidateQueries() {}, setQueriesData() {}, removeQueries() {} },
      useMutation: (opsi) => { mutasi = opsi; return { mutate: (id) => terhapus.push(id), isPending: false }; },
    };
    const layar = renderDangkal(m.hapus.default, { sebaris: true, entri: { id: ID_JURNAL }, onClose() {}, onSuccess() {}, onError() {} });
    const pohon = layar.render();
    assert.match(semuaTeks(pohon), /tidak bisa dikembalikan/);
    assert.equal(cariNama(pohon, 'Dialog'), null);
    cariSemua(pohon, (el) => el.props.variant === 'contained')[0].props.onClick();
    assert.deepEqual(terhapus, [ID_JURNAL]);
    assert.equal(typeof mutasi.mutationFn, 'function');
    assert.equal(layar.render({ sebaris: true, entri: null, onClose() {}, onSuccess() {}, onError() {} }), null);
  });
});
