// Salinan data murid di layar BK selain jurnal dan riwayat: jadwal (kalender, rel, rincian, formulir ubah), papan
// pengaduan, pemetaan, pencarian, dan dasbor. Data privat tidak tampil sebelum ada jawaban sukses pada pembukaan itu,
// disembunyikan bila pemeriksaan ulangnya gagal atau luring, dan isian formulir tetap ada.
import { afterEach, before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { onlineManager } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';
import { GANGGUAN, ID_JURNAL, ID_MURID, MURID, TIRUAN_BK, buatLingkungan, catatan, galat, jeda } from './ujiBk.js';

let m;
before(async () => {
  m = await muatModulUji({
    jadwal: 'src/views/apps/guru-bk/jadwal/JadwalKonselingPage.jsx',
    rincian: 'src/apps/guru-bk/jadwal/JadwalDetailDialog.jsx',
    formulir: 'src/apps/guru-bk/jadwal/JadwalFormDialog.jsx',
    pengaduan: 'src/views/apps/guru-bk/pengaduan/PengaduanList.jsx',
    pemetaan: 'src/views/apps/guru-bk/pemetaan-siswa/PemetaanSiswaList.jsx',
    dasbor: 'src/views/dashboard/GuruBk.jsx',
    cari: 'src/layouts/guru-bk/useSumberPencarianBk.js',
    hasilCari: 'src/layouts/guru-bk/pencarianBk.js',
    terakhir: 'src/apps/guru-bk/muridTerakhir.js',
    akses: 'src/components/jurnal-bk/aksesBk.js',
  }, {
    tiruan: {
      ...TIRUAN_BK,
      '(^|/)useKonteksKerangkaBk(\\.js)?$': 'export default () => ({ aktif: true, konteks: { is_koordinator: Boolean(globalThis.__koordinator), kelas: [] } });',
      '(^|/)useSchoolTimezone$': "export const useSchoolTimezone = () => 'Asia/Jakarta'; export const TZ_LABEL = { 'Asia/Jakarta': 'WIB' };",
    },
  });
});

// Kamis 10 Des 2026, 10.00 WIB. Hanya `Date` yang ditiru, penundaan uji tetap berjalan.
const SAAT = Date.UTC(2026, 11, 10, 3, 0, 0);
const HARI = '2026-12-10';
const ID_JADWAL = '33333333-3333-4333-8333-333333333333';
const RAHASIA = /Murid Uji Akses|TOPIK-RAHASIA|CATATAN-RAHASIA|CUPLIKAN-RAHASIA|TIKET-RAHASIA/;

const sesi = (lain = {}) => ({
  id: ID_JADWAL, tanggal: HARI, jam_mulai: '13:00', jam_selesai: '13:45', siswa: [MURID],
  status: { kode: 'terjadwal', label: 'Terjadwal' }, jenis_layanan: { kode: 'konseling_individu', label: 'Konseling Individu' },
  topik: 'TOPIK-RAHASIA', catatan: 'CATATAN-RAHASIA', lokasi: 'Ruang BK 1', bk: { id: 'bk1', nama: 'Guru Penulis' },
  bisa_ubah: true, jurnal_id: null, ...lain,
});
const aduan = {
  id: '44444444-4444-4444-8444-444444444444', kode_tiket: 'TIKET-RAHASIA', cuplikan: 'CUPLIKAN-RAHASIA',
  status: { kode: 'baru' }, kategori: { kode: 'lain', label: 'Lainnya' }, urgensi: { kode: 'normal' },
};

const sehat = (url) => {
  if (url.endsWith('/konteks')) return { data: { id: 'bk1', aktif: true, is_koordinator: false, kelas: [MURID.kelas] } };
  if (url.endsWith('/jadwal')) return { data: [sesi()] };
  if (url.includes('/jadwal/')) return { data: sesi() };
  if (url.endsWith('/pengaduan')) return { data: [aduan], meta: { total: 40, ringkasan: { aktif: 1, baru: 1 } } };
  if (url.endsWith('/pemetaan/siswa')) return { data: [MURID], meta: { total: 40 } };
  if (url.endsWith('/ringkasan')) return { data: { total_siswa: 40, siswa_prioritas: [], per_kelas: [], dimensi: [] } };
  if (url.endsWith('/jurnal')) return { data: [], meta: { total: 0 } };
  if (url.includes('/jurnal/')) return { data: catatan() };
  return { data: null };
};

let env;
beforeEach(() => {
  mock.timers.enable({ apis: ['Date'], now: SAAT });
  env = buatLingkungan();
  env.jawab = sehat;
});
afterEach(() => { env.tutup(); mock.timers.reset(); });

const teks = (nilai) => JSON.stringify(nilai) ?? '';
const muat = async (layar) => { layar.render(); await layar.tunggu(); return layar.tunggu(); };
const minta = (akhir) => env.panggilan.filter((p) => p.url.endsWith(akhir)).length;
const PERIKSA_ULANG = {
  'galat jaringan': () => { env.jawab = () => { throw galat(); }; },
  'galat 500': () => { env.jawab = () => { throw galat(500); }; },
  luring: () => { onlineManager.setOnline(false); },
};
const periksaUlang = async (layar, ganggu) => {
  ganggu();
  // Luring: permintaan ulang dijeda dan janjinya baru selesai saat daring, jadi tidak ditunggu.
  env.qc.refetchQueries({ type: 'active' }).catch(() => {});
  await layar.tunggu();
  return layar.tunggu();
};

describe('Jadwal Konseling: daftar', () => {
  const buka = () => env.pasang(m.jadwal.default);
  const isi = (pohon) => [cariNama(pohon, 'KalenderBk')?.props.jadwalList ?? null,
    cariNama(pohon, 'RelJadwal').props.agendaHariIni, cariNama(pohon, 'RelJadwal').props.perluHasil];
  const KOSONG = [null, [], null];

  for (const [nama, ganggu] of Object.entries(GANGGUAN)) {
    it(`dibuka lagi saat ${nama}: kalender dan rel pembukaan sebelumnya tidak tampil`, async () => {
      assert.equal(isi(await muat(buka()))[0].length, 1);
      ganggu(env);
      const layar = buka();
      assert.deepEqual(isi(layar.render()), KOSONG);
      await jeda(60);
      const pohon = layar.render();
      assert.deepEqual(isi(pohon), KOSONG);
      assert.ok(cariNama(pohon, 'BilahGalatBk'), 'galat ditampilkan, bukan rangka tanpa akhir');
      assert.equal(cariNama(pohon, 'RelJadwal').props.galat, true);
      assert.equal(cariNama(pohon, 'RelJadwal').props.galatPerlu, true);
    });
  }

  for (const [nama, ganggu] of Object.entries(PERIKSA_ULANG)) {
    it(`pemeriksaan ulang ${nama}: kalender dan rel dikosongkan, coba lagi memulihkan`, async () => {
      const layar = buka();
      await muat(layar);
      let pohon = await periksaUlang(layar, ganggu);
      assert.deepEqual(isi(pohon), KOSONG);
      assert.equal(cariNama(pohon, 'BilahJadwal').props.hitungStatus, null);
      env.jawab = sehat;
      onlineManager.setOnline(true);
      cariNama(pohon, 'BilahGalatBk').props.onCobaLagi();
      cariNama(pohon, 'RelJadwal').props.onMuatUlang();
      await layar.tunggu();
      pohon = await layar.tunggu();
      assert.equal(isi(pohon)[0].length, 1);
    });
  }

  it('satu permintaan per daftar, berapa pun jumlah sesinya', async () => {
    env.jawab = (url) => (url.endsWith('/jadwal')
      ? { data: Array.from({ length: 30 }, (_, i) => sesi({ id: `j${i}` })) } : sehat(url));
    await muat(buka());
    assert.equal(minta('/jadwal'), 3);
    assert.equal(env.panggilan.filter((p) => p.url.includes('/jadwal/')).length, 0);
  });
});

describe('Jadwal Konseling: rincian dan formulir ubah', () => {
  const buka = () => env.pasang(m.jadwal.default);
  const pilih = async (layar) => {
    const pohon = await muat(layar);
    cariNama(pohon, 'KalenderBk').props.onPilihSesi(sesi());
    layar.render();
    await layar.tunggu();
    return layar.tunggu();
  };
  const rincian = (pohon) => cariNama(pohon, 'JadwalDetailDialog').props;
  const mintaRincian = () => minta(`/jadwal/${ID_JADWAL}`);

  it('rincian menunggu satu GET per pembukaan dan memakai jawabannya, bukan baris daftar', async () => {
    env.jawab = (url) => (url.includes('/jadwal/') ? { data: sesi({ topik: 'TOPIK-TERBARU' }) } : sehat(url));
    const layar = buka();
    const pohon = await muat(layar);
    cariNama(pohon, 'KalenderBk').props.onPilihSesi(sesi());
    assert.equal(rincian(layar.render()).jadwal, undefined, 'sebelum jawaban: tanpa salinan');
    await layar.tunggu();
    assert.equal(rincian(await layar.tunggu()).jadwal.topik, 'TOPIK-TERBARU');
    assert.equal(mintaRincian(), 1);
  });

  for (const [nama, ganggu] of Object.entries(PERIKSA_ULANG)) {
    it(`rincian dibuka saat ${nama}: tidak jatuh kembali ke salinan daftar`, async () => {
      const layar = buka();
      const pohon = await muat(layar);
      ganggu();
      cariNama(pohon, 'KalenderBk').props.onPilihSesi(sesi());
      layar.render();
      await jeda(60);
      const props = rincian(layar.render());
      assert.equal(props.jadwal, undefined);
      assert.equal(props.gagal, true);
    });
  }

  it('rincian yang sedang terbuka: pemeriksaan ulang gagal menyembunyikan isi', async () => {
    const layar = buka();
    await pilih(layar);
    const pohon = await periksaUlang(layar, PERIKSA_ULANG['galat 500']);
    assert.equal(rincian(pohon).jadwal, undefined);
    assert.equal(rincian(pohon).gagal, true);
  });

  it('jadwal yang ditolak (404): ditandai ditolak dan daftar dimuat ulang', async () => {
    const layar = buka();
    const pohon = await muat(layar);
    env.jawab = (url) => { if (url.includes('/jadwal/')) throw galat(404); return sehat(url); };
    const sebelum = minta('/jadwal');
    cariNama(pohon, 'KalenderBk').props.onPilihSesi(sesi());
    layar.render();
    await layar.tunggu();
    const props = rincian(await layar.tunggu());
    assert.equal(props.jadwal, undefined);
    assert.equal(props.ditolak, true);
    assert.equal(mintaRincian(), 1);
    assert.ok(minta('/jadwal') > sebelum);
  });

  it('Ubah: memakai rincian yang sama tanpa GET tambahan, tertahan saat pemeriksaan ulang gagal', async () => {
    const layar = buka();
    const pohon = await pilih(layar);
    rincian(pohon).onUbah(rincian(pohon).jadwal);
    const form = (p) => cariNama(p, 'JadwalFormDialog').props;
    let isi = await layar.tunggu();
    assert.equal(form(isi).tahan, null);
    assert.equal(mintaRincian(), 1);
    isi = await periksaUlang(layar, PERIKSA_ULANG['galat 500']);
    assert.ok(form(isi).tahan, 'formulir diberi tahu untuk menahan isinya');
  });

  it('Ubah: status terbaru diteruskan terpisah dari salinan awal, dan ada jalan ke rincian tanpa GET tambahan', async () => {
    const layar = buka();
    const pohon = await pilih(layar);
    rincian(pohon).onUbah(rincian(pohon).jadwal);
    const form = (p) => cariNama(p, 'JadwalFormDialog').props;
    assert.equal(form(await layar.tunggu()).terkini.status.kode, 'terjadwal');
    env.jawab = (url) => (url.includes('/jadwal/') ? { data: sesi({ status: { kode: 'selesai', label: 'Selesai' } }) } : sehat(url));
    await env.qc.refetchQueries({ queryKey: ['bk-jadwal-detail'] });
    const isi = form(await layar.tunggu());
    assert.equal(isi.terkini.status.kode, 'selesai');
    assert.equal(isi.jadwal.status.kode, 'terjadwal', 'salinan awal draf tidak ikut berganti');
    const sebelum = mintaRincian();
    isi.onLihatRincian();
    const sesudah = await layar.tunggu();
    assert.equal(cariNama(sesudah, 'JadwalFormDialog'), null);
    assert.equal(rincian(sesudah).jadwal.status.kode, 'selesai');
    assert.equal(mintaRincian(), sebelum);
  });

  it('isi dialog rincian tanpa jawaban: tidak menyebut data, ada coba lagi', () => {
    let diulang = 0;
    env.pasang(m.rincian.default);
    globalThis.__uji.useMutation = () => ({ mutate() {}, isPending: false });
    const dialog = renderDangkal(m.rincian.default, {
      gagal: true, onCobaLagi: () => { diulang += 1; }, onClose() {}, onUbah() {}, onPesan() {}, onLihatCatatan() {},
    });
    const pohon = dialog.render();
    assert.ok(cariNama(pohon, 'DialogBk'));
    assert.doesNotMatch(teks(pohon), RAHASIA);
    cariNama(pohon, 'KeadaanRincian').props.onCobaLagi();
    assert.equal(diulang, 1);
  });

  it('formulir ubah tertahan: isinya disembunyikan, simpan ditahan, ketikan kembali sesudah pulih', () => {
    const kirim = [];
    env.pasang(m.formulir.default);
    globalThis.__uji.useMutation = () => ({ mutate: (p) => kirim.push(p), isPending: false });
    const props = { jadwal: sesi({ tanggal: '2999-12-01' }), onClose() {}, onSuccess() {} };
    const dialog = renderDangkal(m.formulir.default, props);
    const topik = (pohon) => cariSemua(pohon, (el) => String(el.props.placeholder ?? '').startsWith('Mis. evaluasi'))[0];
    const simpan = (pohon) => cariSemua(pohon, (el) => el.props.variant === 'contained' && el.props.onClick)[0].props;
    topik(dialog.render()).props.onChange({ target: { value: 'Topik ketikan guru' } });
    const tertahan = dialog.render({ ...props, tahan: 'TANDA-TAHAN' });
    assert.doesNotMatch(teks(tertahan), RAHASIA);
    assert.doesNotMatch(teks(tertahan), /Topik ketikan guru|1 Desember/);
    assert.match(teks(tertahan), /TANDA-TAHAN/);
    assert.equal(simpan(tertahan).disabled, true);
    simpan(tertahan).onClick();
    assert.deepEqual(kirim, []);
    const pulih = dialog.render({ ...props, tahan: null });
    assert.equal(topik(pulih).props.value, 'Topik ketikan guru');
  });
});

describe('Jadwal Konseling: catatan hasil sesi', () => {
  it('membuka catatan hasil tidak memanggil rincian jurnal sendiri: dialog catatan yang mengambilnya sekali', async () => {
    env.jawab = (url) => (url.includes('/jadwal/') ? { data: sesi({ jurnal_id: ID_JURNAL }) } : sehat(url));
    const layar = env.pasang(m.jadwal.default);
    const pohon = await muat(layar);
    cariNama(pohon, 'KalenderBk').props.onPilihSesi(sesi());
    layar.render();
    await layar.tunggu();
    cariNama(await layar.tunggu(), 'JadwalDetailDialog').props.onLihatCatatan(ID_JURNAL);
    const sesudah = await layar.tunggu();
    assert.equal(minta(`/jurnal/${ID_JURNAL}`), 0);
    assert.deepEqual(cariNama(sesudah, 'PenangananDetailDialog').props.entri, { id: ID_JURNAL });
  });
});

describe('Papan pengaduan', () => {
  const buka = () => env.pasang(m.pengaduan.default);
  const papan = (pohon) => cariNama(pohon, 'PapanPengaduan');
  const bersih = (pohon) => {
    assert.equal(papan(pohon), null);
    assert.doesNotMatch(teks(pohon), RAHASIA);
  };

  for (const [nama, ganggu] of Object.entries(GANGGUAN)) {
    it(`dibuka lagi saat ${nama}: kartu pembukaan sebelumnya tidak tampil`, async () => {
      assert.ok(papan(await muat(buka())));
      ganggu(env);
      const layar = buka();
      bersih(layar.render());
      await jeda(60);
      const pohon = layar.render();
      bersih(pohon);
      assert.ok(cariNama(pohon, 'BilahGalatBk'));
    });
  }

  for (const [nama, ganggu] of Object.entries(PERIKSA_ULANG)) {
    it(`pemeriksaan ulang ${nama}: papan disembunyikan`, async () => {
      const layar = buka();
      await muat(layar);
      const pohon = await periksaUlang(layar, ganggu);
      bersih(pohon);
      assert.ok(cariNama(pohon, 'BilahGalatBk'));
    });
  }

  it('saringan berganti: kartu saringan lama tidak diteruskan', async () => {
    const layar = buka();
    await muat(layar);
    env.jawab = () => new Promise(() => {});
    globalThis.__uji.searchParams = [new URLSearchParams('kelompok=arsip'), () => {}];
    const pohon = layar.render();
    assert.equal(papan(pohon), null);
    assert.ok(cariNama(pohon, 'RangkaPapan'));
  });
});

describe('Pemetaan Murid', () => {
  const buka = () => env.pasang(m.pemetaan.default);
  const tabel = (pohon) => cariNama(pohon, 'TabelPemetaan').props;

  for (const [nama, ganggu] of Object.entries(PERIKSA_ULANG)) {
    it(`pemeriksaan ulang daftar ${nama}: nama murid dikosongkan`, async () => {
      const layar = buka();
      assert.equal(tabel(await muat(layar)).siswaList.length, 1);
      ganggu();
      env.qc.refetchQueries({ queryKey: ['bk-pemetaan-siswa'] }).catch(() => {});
      await layar.tunggu();
      const pohon = await layar.tunggu();
      assert.deepEqual(tabel(pohon).siswaList, []);
      assert.equal(tabel(pohon).isError, true);
    });
  }

  it('dibuka lagi saat galat: daftar pembukaan sebelumnya tidak tampil', async () => {
    await muat(buka());
    env.jawab = (url) => { if (url.endsWith('/pemetaan/siswa')) throw galat(500); return sehat(url); };
    const layar = buka();
    assert.deepEqual(tabel(layar.render()).siswaList, []);
    await jeda(60);
    assert.deepEqual(tabel(layar.render()).siswaList, []);
  });

  it('saringan berganti tidak meneruskan baris lama; "muat lagi" meneruskan baris yang sudah terbukti', async () => {
    const layar = buka();
    await muat(layar);
    env.jawab = (url) => (url.endsWith('/pemetaan/siswa') ? new Promise(() => {}) : sehat(url));
    tabel(layar.render()).onMuatLagi();
    assert.equal(tabel(layar.render()).siswaList.length, 1);
    globalThis.__uji.searchParams = [new URLSearchParams('sort=perhatian'), () => {}];
    const pohon = layar.render();
    assert.deepEqual(tabel(pohon).siswaList, []);
    assert.equal(tabel(pohon).isLoading, true);
  });
});

describe('Pencarian bilah atas', () => {
  const Kait = (props) => m.cari.default(props.kata, { terbuka: props.terbuka });
  const pasangCari = () => env.pasang(Kait, { kata: 'mur', terbuka: true });
  const nama = (hasil) => hasil.sumber.murid.data?.map((s) => s.nama) ?? [];

  it('panel dibuka lagi saat server gagal: hasil pembukaan sebelumnya tidak tampil', async () => {
    const layar = pasangCari();
    let hasil = await muat(layar);
    assert.deepEqual(nama(hasil), [MURID.nama]);
    layar.render({ kata: 'mur', terbuka: false });
    await jeda(350);
    layar.render();
    env.jawab = (url) => { if (url.endsWith('/pemetaan/siswa')) throw galat(500); return sehat(url); };
    layar.render({ kata: 'mur', terbuka: true });
    await jeda(350);
    hasil = await layar.tunggu();
    hasil = await layar.tunggu();
    assert.deepEqual(nama(hasil), []);
    assert.equal(hasil.sumber.murid.isError, true);
  });

  // Jeda tutup-buka sengaja di bawah JEDA_MS: kata tertunda belum sempat berubah.
  const tutupLaluBuka = async (layar, kata = 'mur') => {
    layar.render({ kata: 'mur', terbuka: false });
    await jeda(50);
    return layar.render({ kata, terbuka: true });
  };
  const mintaMurid = () => env.panggilan.filter((p) => p.url.endsWith('/pemetaan/siswa')).map((p) => p.params.q);

  it('dibuka lagi lebih cepat dari jeda: satu GET baru, hasil lama tidak tampil sebelum jawabannya', async () => {
    const layar = pasangCari();
    await muat(layar);
    assert.deepEqual(mintaMurid(), ['mur']);
    let lepas;
    env.jawab = (url) => (url.endsWith('/pemetaan/siswa') ? new Promise((r) => { lepas = r; }) : sehat(url));
    assert.deepEqual(nama(await tutupLaluBuka(layar)), []);
    await jeda(350);
    assert.deepEqual(nama(layar.render()), []);
    assert.deepEqual(mintaMurid(), ['mur', 'mur']);
    lepas({ data: [MURID] });
    assert.deepEqual(nama(await layar.tunggu()), [MURID.nama]);
  });

  it('dibuka lagi lebih cepat dari jeda saat server gagal: nama lama tidak tampil', async () => {
    const layar = pasangCari();
    await muat(layar);
    env.jawab = (url) => { if (url.endsWith('/pemetaan/siswa')) throw galat(500); return sehat(url); };
    await tutupLaluBuka(layar);
    await jeda(350);
    const hasil = await layar.tunggu();
    assert.deepEqual(nama(hasil), []);
    assert.equal(hasil.sumber.murid.isError, true);
    assert.equal(mintaMurid().length, 2);
  });

  it('dibuka lagi lebih cepat dari jeda dengan kata lain: hanya kata baru yang diminta', async () => {
    const layar = pasangCari();
    await muat(layar);
    await tutupLaluBuka(layar, 'muri');
    await jeda(400);
    await layar.tunggu();
    assert.deepEqual(mintaMurid(), ['mur', 'muri']);
  });

  it('panel tertutup tidak mengambil data, juga saat daftar disegarkan', async () => {
    globalThis.__koordinator = true;
    try {
      const layar = pasangCari();
      await muat(layar);
      const sebelum = env.panggilan.length;
      for (const tunggu of [0, 350]) {
        layar.render({ kata: 'mur', terbuka: false });
        await jeda(tunggu);
        layar.render();
        await env.qc.invalidateQueries({ queryKey: ['bk-pemetaan-siswa'] });
        await env.qc.invalidateQueries({ queryKey: ['bk-referensi-kelas'] });
        await layar.tunggu();
        assert.equal(env.panggilan.length, sebelum);
      }
    } finally {
      globalThis.__koordinator = false;
    }
  });

  it('pemeriksaan ulang gagal: nama hilang dari hasil', async () => {
    const layar = pasangCari();
    assert.deepEqual(nama(await muat(layar)), [MURID.nama]);
    const hasil = await periksaUlang(layar, PERIKSA_ULANG.luring);
    assert.deepEqual(nama(hasil), []);
  });

  it('penyusun hasil mengutamakan galat daripada salinan', () => {
    const hasil = m.hasilCari.susunHasilBk({
      kata: 'mur', kataTertunda: 'mur', menu: [],
      sumber: { aktif: true, koordinator: false, murid: { data: [MURID], isError: true }, kelas: { data: [] } },
    });
    assert.deepEqual(hasil.datar, []);
    assert.equal(hasil.grup[0].galat.length, 1);
  });

  it('pintasan murid terakhir dilupakan saat akses murid ditolak dari jalur mana pun', () => {
    m.terakhir.catatMuridDilihat(MURID);
    assert.equal(m.terakhir.muridTerakhir().length, 1);
    m.akses.buangCacheMurid(env.qc, ID_MURID);
    assert.deepEqual(m.terakhir.muridTerakhir(), []);
  });
});

describe('Dasbor: kartu jadwal dan pengaduan', () => {
  const buka = () => {
    const layar = env.pasang(m.dasbor.default);
    globalThis.__uji.searchParams = [new URLSearchParams('bagian=layanan'), () => {}];
    return layar;
  };
  const isi = (pohon) => [cariNama(pohon, 'LinimasaJadwal')?.props, cariNama(pohon, 'DaftarPengaduan')?.props];

  for (const [nama, ganggu] of Object.entries(PERIKSA_ULANG)) {
    it(`pemeriksaan ulang ${nama}: kedua kartu dikosongkan dan menampilkan galat`, async () => {
      const layar = buka();
      const [jadwal, pengaduan] = isi(await muat(layar));
      assert.equal(jadwal.data.length, 1);
      assert.equal(pengaduan.list.length, 1);
      const [j, p] = isi(await periksaUlang(layar, ganggu));
      assert.deepEqual(j.data, []);
      assert.ok(j.galat);
      assert.deepEqual(p.list, []);
      assert.ok(p.galat);
    });
  }

  it('dibuka lagi saat galat: salinan pembukaan sebelumnya tidak tampil', async () => {
    await muat(buka());
    env.jawab = (url) => { if (url.endsWith('/jadwal') || url.endsWith('/pengaduan')) throw galat(500); return sehat(url); };
    const layar = buka();
    const [j, p] = isi(layar.render());
    assert.deepEqual([j.data, p.list], [[], []]);
    await jeda(60);
    const [j2, p2] = isi(layar.render());
    assert.deepEqual([j2.data, p2.list], [[], []]);
  });
});
