// Riwayat Murid: penolakan akses, paginasi di atas 200, galat bukan data kosong, dan murid lewat state router.
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';
import { GANGGUAN, ID_MURID, MURID, TIRUAN_BK, buatLingkungan, catatan, galat, jeda } from '../../../components/jurnal-bk/ujiBk.js';

let m;
before(async () => {
  m = await muatModulUji({
    halaman: 'src/apps/guru-bk/riwayat/HalamanRiwayat.jsx',
    daftar: 'src/apps/guru-bk/riwayat/DaftarMurid.jsx',
  }, { tiruan: TIRUAN_BK });
});

let env;
beforeEach(() => { env = buatLingkungan(); env.jawab = sehat; });
afterEach(() => env.tutup());

const sehat = (url) => {
  if (url.endsWith('/riwayat')) return { data: [{ siswa: MURID, jumlah_penanganan: 1 }], meta: { total: 450 } };
  if (url.includes('/riwayat/')) return { data: { siswa: MURID, ringkasan: { total: 1 }, penanganan: [catatan()] } };
  return { data: null };
};
const pasang = (opsi, props = { siswaId: ID_MURID }) => env.pasang(m.halaman.default, props, opsi);
const panel = (pohon) => cariNama(pohon, 'PanelRiwayat').props;
const daftar = (pohon) => cariNama(pohon, 'DaftarMurid').props;
const paramDaftar = () => env.panggilan.filter((p) => p.url.endsWith('/riwayat')).at(-1).params;
const muat = async (layar) => { layar.render(); await layar.tunggu(); return layar.tunggu(); };

describe('akses ditolak', () => {
  it('404 sesudah tampil: identitas, isi, aksi lewat dialog, dan cache hilang tanpa permintaan berulang', async () => {
    const layar = pasang();
    const awal = await muat(layar);
    assert.equal(panel(awal).siswa.nama, MURID.nama);
    panel(awal).onUnduh();
    panel(awal).onHapus(catatan());
    panel(awal).onDetail(catatan());

    env.jawab = (url) => { if (url.includes('/riwayat/')) throw galat(404); return sehat(url); };
    await env.qc.refetchQueries({ queryKey: ['bk-riwayat-detail'] });
    const pohon = await layar.tunggu();
    assert.equal(panel(pohon).ditolak, true);
    assert.equal(panel(pohon).siswa, undefined);
    assert.deepEqual(panel(pohon).penanganan, []);
    assert.equal(cariNama(pohon, 'ExportProfilBkDialog').props.siswa, null);
    assert.equal(cariNama(pohon, 'HapusPenangananDialog').props.entri, null);
    assert.equal(cariNama(pohon, 'PenangananDetailDialog').props.entri, null);
    assert.equal(daftar(pohon).rows.length, 0, 'murid yang ditolak tidak tersisa di daftar');

    await jeda(60);
    layar.render();
    const rincian = env.panggilan.filter((p) => p.url.includes('/riwayat/')).length;
    assert.equal(rincian, 2);
    assert.deepEqual(env.dataCache(['bk-riwayat-detail', ID_MURID]), []);
  });

  it('dari cache: isi lama tidak tampil sebelum server menjawab', async () => {
    env.qc.setQueryData(['bk-riwayat-detail', ID_MURID], { siswa: MURID, penanganan: [] });
    env.jawab = (url) => { if (url.includes('/riwayat/')) throw galat(404); return sehat(url); };
    const layar = pasang();
    assert.equal(panel(layar.render()).siswa, undefined);
    assert.equal(panel(await layar.tunggu()).siswa, undefined);
  });

  it('cache riwayat tidak menyimpan isi catatan rahasia', async () => {
    await muat(pasang());
    assert.equal(env.dataCache(['bk-riwayat-detail', ID_MURID]).length, 1);
    assert.doesNotMatch(JSON.stringify(env.dataCache(['bk-riwayat-detail', ID_MURID])), /ISI-/);
  });

  for (const [nama, ganggu] of Object.entries(GANGGUAN)) {
    it(`cache terisi sebelum dibuka, ${nama}: panel tidak menampilkan salinan dan menandai gagal`, async () => {
      env.qc.setQueryData(['bk-riwayat-detail', ID_MURID], { siswa: MURID, penanganan: [catatan({ rahasia: false })] });
      ganggu(env);
      const layar = pasang();
      assert.equal(panel(layar.render()).siswa, undefined);
      await jeda(60);
      const pohon = layar.render();
      assert.equal(panel(pohon).siswa, undefined);
      assert.deepEqual(panel(pohon).penanganan, []);
      assert.equal(panel(pohon).gagal, true);
    });
  }
});

describe('paginasi di atas 200 murid', () => {
  it('halaman berikutnya meminta page 2 dengan limit tetap; saringan lain kembali ke halaman 1', async () => {
    const layar = pasang();
    let pohon = await muat(layar);
    assert.equal(daftar(pohon).total, 450);
    daftar(pohon).onHalaman(2);
    pohon = await muat(layar);
    assert.deepEqual([paramDaftar().page, paramDaftar().limit], [2, 200]);
    globalThis.__uji.searchParams = [new URLSearchParams('kelas=7'), () => {}];
    await muat(layar);
    assert.deepEqual([paramDaftar().page, paramDaftar().kelas_id], [1, '7']);
  });

  it('DaftarMurid menampilkan total dan tombol halaman', () => {
    const pindah = [];
    globalThis.__uji = {};
    const props = {
      rows: [], onPilih: () => {}, onLingkup: () => {}, onCari: () => {}, onToggleFilter: () => {}, onFilter: () => {},
      daftarKelas: [], halaman: 2, perHalaman: 200, total: 450, onHalaman: (n) => pindah.push(n),
    };
    const pohon = renderDangkal(m.daftar.default, props).render();
    assert.match(JSON.stringify(pohon), /Halaman 2 dari 3 · 450 murid/);
    cariSemua(pohon, (_el, n) => n === 'TombolKecil').forEach((t) => t.props.onClick());
    assert.deepEqual(pindah, [1, 3]);
  });
});

describe('galat bukan data kosong', () => {
  it('daftar gagal: ditandai gagal dengan coba lagi', async () => {
    env.jawab = (url) => { if (url.endsWith('/riwayat')) throw galat(500); return sehat(url); };
    const layar = pasang(undefined, {});
    layar.render();
    await jeda(60);
    assert.equal(daftar(layar.render()).gagal, true);
  });

  it('rincian gagal: panel galat, bukan rangka memuat tanpa akhir', async () => {
    env.jawab = (url) => { if (url.includes('/riwayat/')) throw galat(500); return sehat(url); };
    const layar = pasang();
    layar.render();
    await jeda(60);
    assert.equal(panel(layar.render()).gagal, true);
  });
});

describe('murid tidak masuk URL', () => {
  it('jurnal dan jadwal memakai state router', async () => {
    const pohon = await muat(pasang());
    panel(pohon).onCatat();
    panel(pohon).onJadwalkan();
    const state = { muridTerpilih: { id: ID_MURID } }; // tanpa nama dan kelas: layar tujuan mengambilnya sendiri
    assert.deepEqual(env.pindah, [
      ['/dashboard/guru-bk/jurnal/tambah', { state }],
      ['/dashboard/guru-bk/jadwal', { state }],
    ]);
  });

  it('membaca muridTerpilih dari state sebagai murid yang dibuka', async () => {
    const lain = '33333333-3333-4333-8333-333333333333';
    await muat(pasang({ state: { muridTerpilih: { id: lain } } }, {}));
    assert.ok(env.panggilan.some((p) => p.url.endsWith(`/riwayat/${lain}`)));
  });
});

describe('hapus catatan yang gagal', () => {
  it('pesannya tampil sebagai galat, bukan sukses; sukses sesudahnya mengganti galat', async () => {
    const layar = pasang();
    let pohon = await muat(layar);
    const dialog = () => cariNama(pohon, 'HapusPenangananDialog').props;
    dialog().onError('Catatan gagal dihapus');
    pohon = layar.render();
    let alert = cariNama(pohon, 'Alerts').props;
    assert.equal(alert.error, 'Catatan gagal dihapus');
    assert.ok(!alert.success);

    dialog().onSuccess('Catatan dihapus');
    pohon = layar.render();
    alert = cariNama(pohon, 'Alerts').props;
    assert.equal(alert.success, 'Catatan dihapus');
    assert.ok(!alert.error);
    layar.bongkar();
  });
});

describe('daftar kosong', () => {
  const judul = (props) => {
    const pohon = renderDangkal(m.daftar.default, {
      rows: [], perHalaman: 50, daftarKelas: [], lingkup: 'saya', adaRiwayat: true,
      onPilih: () => {}, onLingkup: () => {}, onCari: () => {}, onToggleFilter: () => {}, onFilter: () => {}, ...props,
    }).render();
    return cariNama(pohon, 'KeadaanKosongBk').props.judul;
  };

  it('semua murid ditampilkan dan tetap kosong: memang belum ada murid', () => {
    assert.equal(judul({ adaRiwayat: false }), 'Belum ada murid');
  });

  it('dengan saringan lain: tidak cocok', () => {
    for (const saringan of [{ kelasId: 'k-1' }, { kategori: 'akademik' }, { tindakLanjut: true }, { cari: 'bu' },
      { isKoordinator: true, lingkup: 'semua' }]) {
      assert.equal(judul({ adaRiwayat: false, ...saringan }), 'Tidak ada murid yang cocok', JSON.stringify(saringan));
    }
  });

  it('bawaan (hanya yang punya riwayat): belum ada riwayat', () => {
    assert.equal(judul({}), 'Belum ada riwayat penanganan');
  });
});
