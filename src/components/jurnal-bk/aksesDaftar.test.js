// Daftar dan dialog privat BK: tidak ada salinan sebelum jawaban sukses pada pembukaan dan saringan ini, disembunyikan bila
// pemeriksaan ulang gagal, tanpa permintaan per baris.
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { onlineManager } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji } from '../../utils/ujiKomponen.js';
import { GANGGUAN, ID_MURID, MURID, TIRUAN_BK, buatLingkungan, catatan, galat, jeda } from './ujiBk.js';

let m;
before(async () => {
  m = await muatModulUji({
    harian: 'src/views/apps/guru-bk/jurnal/JurnalHarianPage.jsx',
    riwayat: 'src/apps/guru-bk/riwayat/HalamanRiwayat.jsx',
    dasbor: 'src/views/dashboard/GuruBk.jsx',
    dialog: 'src/components/jurnal-bk/PenangananDetailDialog.jsx',
    linimasa: 'src/apps/guru-bk/jurnal/LinimasaJurnal.jsx',
  }, { tiruan: TIRUAN_BK });
});

let env;
beforeEach(() => { env = buatLingkungan(); env.jawab = sehat; });
afterEach(() => env.tutup());

const BARIS = catatan({ rahasia: false });
const sehat = (url, params) => {
  if (url.endsWith('/konteks')) return { data: { aktif: true, is_koordinator: false, kelas: [] } };
  if (url.endsWith('/jurnal')) return { data: params.limit === 1 ? [] : [BARIS], meta: { total: 60 } };
  if (url.includes('/jurnal/')) return { data: BARIS };
  if (url.endsWith('/riwayat')) return { data: [{ siswa: MURID, jumlah_penanganan: 1 }], meta: { total: 1 } };
  if (url.includes('/riwayat/')) return { data: { siswa: MURID, ringkasan: { total: 1 }, penanganan: [BARIS] } };
  if (url.endsWith('/ringkasan')) return { data: { total_siswa: 40, siswa_prioritas: [{ ...MURID, perhatian: [] }], per_kelas: [] } };
  if (url.endsWith('/jadwal')) return { data: [] };
  if (url.endsWith('/pengaduan')) return { data: [], meta: { ringkasan: {} } };
  return { data: null };
};
const NAMA = /Murid Uji Akses|Judul catatan uji|X-1/;
const teks = (pohon) => JSON.stringify(pohon);
const muat = async (layar) => { layar.render(); await layar.tunggu(); return layar.tunggu(); };
const ke = (akhir) => env.panggilan.filter((p) => p.url.endsWith(akhir)).length;
const gagalkanSemua = async () => { env.jawab = () => { throw galat(500); }; await env.qc.refetchQueries({ type: 'active' }); };

const PERIKSA_ULANG = {
  'galat jaringan': async () => { env.jawab = () => { throw galat(); }; },
  'galat 500': async () => { env.jawab = () => { throw galat(500); }; },
  luring: async () => { onlineManager.setOnline(false); },
};

describe('Jurnal Harian', () => {
  const linimasa = (pohon) => cariNama(pohon, 'LinimasaJurnal').props;
  const buka = () => env.pasang(m.harian.default);

  for (const [nama, ganggu] of Object.entries(GANGGUAN)) {
    it(`dibuka lagi saat ${nama}: baris dan angka pembukaan sebelumnya tidak tampil`, async () => {
      assert.equal(linimasa(await muat(buka())).entriList.length, 1);
      ganggu(env);
      const layar = buka();
      assert.deepEqual(linimasa(layar.render()).entriList, []);
      await jeda(60);
      const pohon = layar.render();
      assert.deepEqual(linimasa(pohon).entriList, []);
      assert.equal(linimasa(pohon).isError, true);
      assert.equal(cariNama(pohon, 'RingkasJurnal').props.isLoading, true);
    });
  }

  it('saringan berganti: baris saringan lama tidak diteruskan selama dimuat maupun sesudah gagal', async () => {
    const layar = buka();
    await muat(layar);
    env.jawab = () => new Promise(() => {});
    globalThis.__uji.searchParams = [new URLSearchParams('kategori=pribadi'), () => {}];
    const memuat = linimasa(layar.render());
    assert.deepEqual(memuat.entriList, []);
    assert.equal(memuat.isLoading, true);
  });

  it('muat lanjut pada saringan yang sama meneruskan baris yang sudah terbukti; satu permintaan per daftar per saringan', async () => {
    const layar = buka();
    await muat(layar);
    layar.render();
    assert.equal(ke('/jurnal'), 3, 'daftar dan dua penghitung');
    env.jawab = () => new Promise(() => {});
    linimasa(layar.render()).onMuatLagi();
    assert.equal(linimasa(layar.render()).entriList.length, 1);
    assert.equal(ke('/jurnal'), 4);
  });

  it('coba lagi memulihkan daftar beserta angka penghitungnya', async () => {
    const layar = buka();
    await muat(layar);
    await gagalkanSemua();
    env.jawab = sehat;
    linimasa(await layar.tunggu()).onCobaLagi();
    const pohon = await layar.tunggu();
    assert.equal(linimasa(pohon).entriList.length, 1);
    assert.equal(cariNama(pohon, 'RingkasJurnal').props.isLoading, false);
  });

  for (const [nama, ganggu] of Object.entries(PERIKSA_ULANG)) {
    it(`pemeriksaan ulang ${nama}: daftar dikosongkan dan dialog hapus ditutup`, async () => {
      const layar = buka();
      cariNama(await muat(layar), 'LinimasaJurnal').props.onHapus(BARIS);
      await ganggu();
      await env.qc.refetchQueries({ type: 'active' });
      const pohon = await layar.tunggu();
      assert.deepEqual(linimasa(pohon).entriList, []);
      assert.equal(linimasa(pohon).isError, true);
      assert.equal(typeof linimasa(pohon).onCobaLagi, 'function');
      assert.equal(cariNama(pohon, 'HapusPenangananDialog').props.entri, null);
    });
  }
});

describe('Riwayat Murid: daftar kiri dan panel', () => {
  const daftar = (pohon) => cariNama(pohon, 'DaftarMurid').props;
  const panel = (pohon) => cariNama(pohon, 'PanelRiwayat').props;
  const buka = (props = {}) => env.pasang(m.riwayat.default, props);

  for (const [nama, ganggu] of Object.entries(GANGGUAN)) {
    it(`dibuka lagi saat ${nama}: daftar pembukaan sebelumnya tidak tampil`, async () => {
      assert.equal(daftar(await muat(buka())).rows.length, 1);
      ganggu(env);
      const layar = buka();
      assert.deepEqual(daftar(layar.render()).rows, []);
      await jeda(60);
      const pohon = layar.render();
      assert.deepEqual(daftar(pohon).rows, []);
      assert.equal(daftar(pohon).gagal, true);
      assert.doesNotMatch(teks(pohon), NAMA);
    });
  }

  it('saringan berganti: baris saringan lama tidak diteruskan', async () => {
    const layar = buka();
    await muat(layar);
    env.jawab = () => new Promise(() => {});
    globalThis.__uji.searchParams = [new URLSearchParams('kelas=7'), () => {}];
    const pohon = layar.render();
    assert.deepEqual(daftar(pohon).rows, []);
    assert.equal(daftar(pohon).isLoading, true);
  });

  it('pemeriksaan ulang gagal sesudah sukses: panel dan dialog unduh dikosongkan, coba lagi memulihkan', async () => {
    const layar = buka({ siswaId: ID_MURID });
    panel(await muat(layar)).onUnduh();
    await gagalkanSemua();
    let pohon = await layar.tunggu();
    assert.equal(panel(pohon).siswa, undefined);
    assert.equal(panel(pohon).gagal, true);
    assert.deepEqual(daftar(pohon).rows, []);
    assert.equal(cariNama(pohon, 'ExportProfilBkDialog').props.siswa, null);

    env.jawab = sehat;
    panel(pohon).onCobaLagi();
    daftar(pohon).onCobaLagi();
    pohon = await layar.tunggu();
    assert.equal(panel(pohon).siswa.nama, MURID.nama);
    assert.equal(daftar(pohon).rows.length, 1);
  });
});

describe('Dasbor: tindak lanjut dan murid prioritas', () => {
  const PANEL = [['', 'DaftarPrioritas', 'siswaList'], ['bagian=tindak-lanjut', 'DaftarTindakLanjut', 'list']];

  for (const [search, komponen, kunci] of PANEL) {
    const buka = () => env.pasang(m.dasbor.default, {}, { search });
    const isi = (pohon) => cariNama(pohon, komponen).props;

    for (const [nama, ganggu] of Object.entries(GANGGUAN)) {
      it(`${komponen} dibuka lagi saat ${nama}: nama dari pembukaan sebelumnya tidak tampil`, async () => {
        assert.equal(isi(await muat(buka()))[kunci].length, 1);
        ganggu(env);
        const layar = buka();
        assert.deepEqual(isi(layar.render())[kunci], []);
        await jeda(60);
        const panel = isi(layar.render());
        assert.deepEqual(panel[kunci], []);
        assert.ok(panel.galat, 'keadaan gagal');
        assert.equal(panel.isLoading, false);
      });
    }

    for (const [nama, ganggu] of Object.entries(PERIKSA_ULANG)) {
      it(`${komponen}, pemeriksaan ulang ${nama}: nama disembunyikan dengan coba lagi`, async () => {
        const layar = buka();
        await muat(layar);
        await ganggu();
        await env.qc.refetchQueries({ type: 'active' });
        const panel = isi(await layar.tunggu());
        assert.deepEqual(panel[kunci], []);
        assert.ok(panel.galat);
        assert.equal(typeof panel.onCobaLagi, 'function');
      });
    }
  }
});

describe('dialog rincian dan baris rahasia', () => {
  const props = (entri) => ({ entri, timezone: 'Asia/Jakarta', onClose: () => {} });
  const IDENTITAS = /Judul catatan uji|Murid Uji Akses|X-1|Guru Penulis|ISI-/;

  for (const rahasia of [true, false]) {
    for (const [nama, ganggu] of Object.entries(GANGGUAN)) {
      it(`dialog (rahasia=${rahasia}), ${nama}: isi dan identitas baris pembuka tidak tampil; ada coba lagi`, async () => {
        ganggu(env);
        const layar = env.pasang(m.dialog.default, props(catatan({ rahasia })));
        assert.doesNotMatch(teks(layar.render()), IDENTITAS);
        await jeda(60);
        const pohon = layar.render();
        assert.doesNotMatch(teks(pohon), IDENTITAS);
        assert.match(teks(pohon), /Isi catatan gagal dimuat/);
        assert.match(teks(pohon), /Coba lagi/);
      });
    }
  }

  it('gagal sesudah sukses: dialog disembunyikan, alasan izin yang sedang diketik bertahan, coba lagi memulihkan', async () => {
    env.jawab = () => ({ data: catatan() });
    const layar = env.pasang(m.dialog.default, props(catatan()));
    const panel = (pohon) => cariNama(pohon, 'AksesRahasiaPanel').props;
    layar.render();
    panel(await layar.tunggu()).onAlasan('alasan yang sedang diketik');
    env.jawab = () => { throw galat(500); };
    await env.qc.refetchQueries({ type: 'active' });
    let pohon = await layar.tunggu();
    assert.doesNotMatch(teks(pohon), IDENTITAS);
    assert.equal(cariNama(pohon, 'AksesRahasiaPanel'), null);

    env.jawab = () => ({ data: catatan() });
    cariSemua(pohon, (_e, n) => n === 'Alert')[0].props.action.props.onClick();
    pohon = await layar.tunggu();
    assert.match(teks(pohon), /ISI-URAIAN/);
    assert.equal(panel(pohon).alasan, 'alasan yang sedang diketik');
  });

  it('baris rahasia yang dibentangkan: gagal sesudah sukses menyembunyikan isi', async () => {
    const layar = env.pasang(m.linimasa.RincianRahasia, { id: BARIS.id, hariIni: '2026-12-02' });
    layar.render();
    assert.ok(cariNama(await layar.tunggu(), 'IsiCatatan'));
    await gagalkanSemua();
    const pohon = await layar.tunggu();
    assert.equal(cariNama(pohon, 'IsiCatatan'), null);
    assert.match(teks(pohon), /Isi catatan gagal dimuat/);
  });
});
