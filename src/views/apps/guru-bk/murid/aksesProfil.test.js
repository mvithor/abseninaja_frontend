// Profil murid: akses ditolak menghapus isi, aksi, dialog, dan cache; galat jaringan dibedakan; murid lewat state router.
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../../../utils/ujiKomponen.js';
import { GANGGUAN, ID_MURID, MURID, TIRUAN_BK, buatLingkungan, catatan, galat, jeda } from '../../../../components/jurnal-bk/ujiBk.js';

let m;
before(async () => {
  m = await muatModulUji({
    profil: 'src/views/apps/guru-bk/murid/HalamanMurid.jsx',
    timeline: 'src/apps/guru-bk/murid/TimelinePenanganan.jsx',
    cache:'src/utils/cacheSesi.js',
  }, { tiruan: TIRUAN_BK });
});

let env;
beforeEach(() => { env = buatLingkungan(); env.jawab = sehat; });
afterEach(() => env.tutup());

const sehat = (url) => {
  if (url.includes('/pemetaan/siswa/')) return { data: { ...MURID, perhatian: [] } };
  if (url.includes('/riwayat/')) return { data: { siswa: MURID, ringkasan: { total: 1 }, penanganan: [catatan()] } };
  return { data: null };
};
const teks = (pohon) => JSON.stringify(pohon);
const pasang = (search) => env.pasang(m.profil.default, {}, { params: { siswaId: ID_MURID }, search });
const tombol = (pohon) => cariSemua(pohon, (_el, n) => n === 'TombolGaris' || n === 'TombolUtama');
const DIALOG = ['ExportProfilBkDialog', 'PenangananDetailDialog', 'HapusPenangananDialog'];
const jumlah = (potongan) => env.panggilan.filter((p) => p.url.includes(potongan)).length;
/** Menunggu sampai tidak ada kueri yang berjalan, termasuk ulang otomatisnya. Jeda tetap gagal di mesin yang sibuk. */
const tenang = async () => {
  const batas = Date.now() + 10_000;
  do { await jeda(); } while (env.qc.isFetching() > 0 && Date.now() < batas);
};

describe('HalamanMurid: akses ditolak', () => {
  for (const [status, sumber] of [[404, '/riwayat/'], [403, '/pemetaan/siswa/']]) {
    it(`${status} pada ${sumber} saat diambil ulang: identitas, aksi, dialog, dan cache hilang`, async () => {
      const layar = pasang('');
      layar.render();
      const awal = await layar.tunggu();
      assert.match(teks(awal), /Murid Uji Akses/);
      tombol(awal)[0].props.onClick(); // buka dialog unduh

      env.jawab = (url) => { if (url.includes(sumber)) throw galat(status); return sehat(url); };
      await env.qc.refetchQueries({ type: 'active' });
      const pohon = await layar.tunggu();
      assert.doesNotMatch(teks(pohon), /Murid Uji Akses|X-1/);
      assert.equal(tombol(pohon).length, 0);
      DIALOG.forEach((nama) => assert.equal(cariNama(pohon, nama), null, nama));
      assert.match(teks(pohon), /Data murid tidak dapat dibuka/);

      const sebelum = env.panggilan.length;
      await jeda(60);
      layar.render();
      assert.equal(env.panggilan.length, sebelum, 'tidak ada permintaan berulang');
      for (const kunci of ['bk-pemetaan-siswa-detail', 'bk-riwayat-detail']) {
        assert.deepEqual(env.dataCache([kunci, ID_MURID]), [], kunci);
      }
      layar.bongkar();
    });
  }

  it('dibuka dari cache: isi lama tidak tampil sebelum server memeriksa akses', async () => {
    env.qc.setQueryData(['bk-pemetaan-siswa-detail', ID_MURID], MURID);
    env.qc.setQueryData(['bk-riwayat-detail', ID_MURID], { siswa: MURID, penanganan: [] });
    env.jawab = () => { throw galat(404); };
    const layar = pasang('');
    assert.doesNotMatch(teks(layar.render()), /Murid Uji Akses/);
    assert.doesNotMatch(teks(await layar.tunggu()), /Murid Uji Akses/);
    assert.equal(jumlah('/riwayat/'), 1, '404 tidak dicoba ulang');
  });

  it('pemeriksaan ulang gagal: identitas dan aksi dikosongkan, pesan gagal dengan coba lagi, lalu pulih', async () => {
    const layar = pasang('');
    layar.render();
    const awal = await layar.tunggu();
    tombol(awal)[0].props.onClick(); // buka dialog unduh
    env.jawab = () => { throw galat(); };
    await env.qc.refetchQueries({ type: 'active' });
    const pohon = await layar.tunggu();
    assert.doesNotMatch(teks(pohon), /Murid Uji Akses|X-1/);
    assert.equal(cariNama(pohon, 'ExportProfilBkDialog').props.siswa, null);
    assert.match(teks(pohon), /Network Error/);
    assert.match(teks(pohon), /Profil gagal dimuat/);
    assert.match(teks(pohon), /Coba lagi/);

    env.jawab = sehat;
    cariNama(pohon, 'KeadaanKosongBk').props.onAksi();
    await env.qc.refetchQueries({ type: 'active' });
    assert.match(teks(await layar.tunggu()), /Murid Uji Akses/);
  });
});

describe('HalamanMurid: salinan cache tidak tampil tanpa jawaban sukses pada pembukaan ini', () => {
  const RAHASIA = /Murid Uji Akses|X-1|Asma-Rahasia|Judul catatan uji/;
  const isiCache = () => {
    env.qc.setQueryData(['bk-pemetaan-siswa-detail', ID_MURID], { ...MURID, perhatian: [], kesehatan: { label: 'Asma-Rahasia' } });
    env.qc.setQueryData(['bk-riwayat-detail', ID_MURID], { siswa: MURID, penanganan: [catatan({ rahasia: false })] });
  };

  for (const [nama, ganggu] of Object.entries(GANGGUAN)) {
    it(`cache terisi sebelum dibuka, ${nama}: profil, riwayat, dan kartu kosong; pesan gagal tampil`, async () => {
      isiCache();
      ganggu(env);
      const profil = pasang('');
      assert.doesNotMatch(teks(profil.render()), RAHASIA);
      await tenang();
      const pohon = profil.render();
      assert.doesNotMatch(teks(pohon), RAHASIA);
      assert.equal(cariNama(pohon, 'KartuDimensi'), null);
      assert.match(teks(pohon), /Profil gagal dimuat/);
      profil.bongkar();

      const riwayat = pasang('tab=riwayat');
      riwayat.render();
      await tenang();
      const linimasa = cariNama(riwayat.render(), 'TimelinePenanganan').props;
      assert.deepEqual(linimasa.entriList, []);
      assert.equal(linimasa.isError, true);
    });

    it(`salinan masih dipakai layar lain, dibuka lagi saat ${nama}: pembukaan baru tidak menumpang`, async () => {
      const pertama = pasang('');
      pertama.render();
      assert.match(teks(await pertama.tunggu()), /Murid Uji Akses/);
      ganggu(env);
      const kedua = pasang('');
      kedua.render();
      await tenang();
      assert.doesNotMatch(teks(kedua.render()), /Murid Uji Akses/);
    });
  }

  it('sesi atau lingkup berganti: jawaban sesi lama tidak tampil sebelum ada jawaban sukses baru', async () => {
    const layar = pasang('');
    layar.render();
    assert.match(teks(await layar.tunggu()), /Murid Uji Akses/);
    GANGGUAN['galat 500'](env);
    m.cache.naikkanGenerasiSesi();
    assert.doesNotMatch(teks(layar.render()), /Murid Uji Akses/);
    await tenang();
    assert.doesNotMatch(teks(layar.render()), /Murid Uji Akses/);
  });
});

describe('HalamanMurid: galat bukan data kosong', () => {
  it('profil gagal: pesan gagal dengan coba lagi, bukan kartu "Belum ada data"', async () => {
    env.jawab = (url) => { if (url.includes('/pemetaan/siswa/')) throw galat(500); return sehat(url); };
    const layar = pasang('');
    layar.render();
    await tenang();
    const pohon = layar.render();
    assert.equal(cariNama(pohon, 'KartuDimensi'), null);
    assert.match(teks(pohon), /Profil gagal dimuat/);
    assert.match(teks(pohon), /Coba lagi/);
  });

  it('riwayat gagal: linimasa dalam keadaan galat, bukan "belum ada catatan"', async () => {
    env.jawab = (url) => { if (url.includes('/riwayat/')) throw galat(500); return sehat(url); };
    const layar = pasang('tab=riwayat');
    layar.render();
    await tenang();
    const linimasa = cariNama(layar.render(), 'TimelinePenanganan');
    assert.equal(linimasa.props.isError, true);
    assert.equal(typeof linimasa.props.onCobaLagi, 'function');
  });

  it('cache riwayat tidak menyimpan isi catatan rahasia', async () => {
    const layar = pasang('tab=riwayat');
    layar.render();
    await layar.tunggu();
    assert.equal(env.dataCache(['bk-riwayat-detail', ID_MURID]).length, 1);
    assert.doesNotMatch(teks(env.dataCache(['bk-riwayat-detail', ID_MURID])), /ISI-/);
    assert.equal(cariNama(layar.render(), 'TimelinePenanganan').props.entriList.length, 1);
  });
});

describe('Timeline penanganan: isi catatan rahasia hanya lewat detail', () => {
  const PROPS = { onDetail: () => {}, hariIni: '2026-12-02', zona: 'Asia/Jakarta' };
  const rincian = (entri) => {
    const baris = cariNama(renderDangkal(m.timeline.default, { ...PROPS, entriList: [entri] }).render(), 'Entri');
    return renderDangkal(baris.type, { ...baris.props, buka: true }).render();
  };

  it('baris rahasia dibentangkan lewat permintaan detail, bukan isi dari daftar', () => {
    globalThis.__uji = {};
    const pohon = rincian(catatan());
    assert.equal(cariNama(pohon, 'IsiLewatDetail').props.id, catatan().id);
    assert.equal(cariNama(pohon, 'IsiEntri'), null);
  });

  it('tombol ubah dan hapus hanya untuk catatan yang boleh diubah', () => {
    globalThis.__uji = {};
    const label = (entri) => cariSemua(rincian(entri), (_el, n) => n === 'TombolIkon').map((el) => el.props.label);
    const aksi = { onUbah: () => {}, onHapus: () => {} };
    Object.assign(PROPS, aksi);
    assert.deepEqual(label(catatan()), ['Lihat rincian']);
    assert.deepEqual(label(catatan({ bisa_ubah: true })), ['Lihat rincian', 'Ubah catatan', 'Hapus catatan']);
  });

  it('isi yang sudah tampil disembunyikan saat pemeriksaan ulang gagal atau izinnya dicabut', async () => {
    env.jawab = () => ({ data: catatan() });
    const layar = env.pasang(m.timeline.IsiLewatDetail, { id: catatan().id, hariIni: '2026-12-02' });
    layar.render();
    assert.ok(cariNama(await layar.tunggu(), 'IsiEntri'));

    env.jawab = () => { throw galat(500); };
    await env.qc.refetchQueries({ type: 'active' });
    let pohon = await layar.tunggu();
    assert.equal(cariNama(pohon, 'IsiEntri'), null);
    assert.match(teks(pohon), /Isi catatan gagal dimuat/);

    env.jawab = () => { throw galat(404); };
    await env.qc.refetchQueries({ type: 'active' });
    pohon = await layar.tunggu();
    assert.equal(cariNama(pohon, 'IsiEntri'), null);
    assert.match(teks(pohon), /Isi catatan tidak dapat dibuka/);
  });
});

describe('HalamanMurid: murid tidak masuk URL', () => {
  it('jurnal, jadwal, dan tambah dari linimasa membawa murid lewat state router', async () => {
    const layar = pasang('tab=riwayat');
    layar.render();
    const pohon = await layar.tunggu();
    const [, jadwal, jurnal] = tombol(pohon);
    jadwal.props.onClick();
    jurnal.props.onClick();
    cariNama(pohon, 'TimelinePenanganan').props.onTambah();
    const state = { muridTerpilih: { id: ID_MURID } }; // tanpa nama dan kelas: layar tujuan mengambilnya sendiri
    assert.deepEqual(env.pindah, [
      ['/dashboard/guru-bk/jadwal', { state }],
      ['/dashboard/guru-bk/jurnal/tambah', { state }],
      ['/dashboard/guru-bk/jurnal/tambah', { state }],
    ]);
  });
});

describe('HalamanMurid: hapus catatan yang gagal', () => {
  it('pesannya tampil sebagai galat, bukan sukses; sukses sesudahnya mengganti galat', async () => {
    const layar = pasang('tab=riwayat');
    layar.render();
    let pohon = await layar.tunggu();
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
