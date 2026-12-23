// Temuan tinjauan Codex atas e71ddb94: akses dicabut melepas data murid, koreksi tidak menimpa perubahan yang lebih baru,
// dan kiriman blok tidak meluas ke jam di luar yang tampil.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { blok, galat, jamKe, jurnalTersimpan, pasang, serverTiruan } from './ujiServer.js';

let m;
before(async () => {
  globalThis.window = Object.assign(new EventTarget(), {
    location: { href: 'http://web.tiruan/x', origin: 'http://web.tiruan', pathname: '/x' },
    history: { length: 3, state: null, pushState: () => {}, back: () => {}, go: () => {} },
  });
  globalThis.document = new EventTarget();
  m = await muatModulUji(
    {
      halaman: 'src/views/apps/guru-sekolah/IsiAbsensiPage.jsx',
      absensi: 'src/apps/guru-sekolah/isi-absensi/PanelAbsensi.jsx',
      jurnal: 'src/apps/guru-sekolah/isi-absensi/PanelJurnal.jsx',
    },
    { tiruan: { 'utils/axiosInstance$': 'module.exports = new Proxy({}, { get: (_, k) => (...a) => globalThis.__klien[k](...a) });' } },
  );
});

const gambar = (komponen, props) => {
  let pohon;
  renderDangkal(() => { pohon = komponen(props); return pohon; }).bongkar();
  return pohon;
};

const layar = async (s, b = blok()) => {
  globalThis.__klien = s.klien;
  const muat = [];
  const r = pasang(m.halaman.LayarSesi, { blok: b, tanggal: '2026-12-16', userId: 7, onMuatJadwal: () => muat.push(1) });
  await r.tunggu();
  const a = () => cariNama(r.nilai(), 'PanelAbsensi')?.props.a;
  const j = () => cariNama(r.nilai(), 'PanelJurnal')?.props.j;
  const teks = () => teksPohon(r.nilai());
  const tab = async (t) => {
    cariSemua(r.nilai(), (e) => e.type === 'button' && teksPohon(e) === t)[0].props.onClick();
    r.gambar();
    await r.tunggu();
  };
  const jalankan = async (fn) => { await fn(); await r.tunggu(); };
  const pilih = (id, label) => { a().pilih(a().murid.find((x) => x.id === id), label); r.gambar(); };
  const semuaHadir = () => { a().semuaHadir(false); r.gambar(); };
  const dilepas = () => cariNama(r.nilai(), 'TanpaAkses') !== null;
  return { ...r, a, j, teks, tab, jalankan, pilih, semuaHadir, dilepas, muat };
};
const tulisan = (s, jenis) => s.tulis.filter(([x]) => x === jenis).map(([, badan]) => badan);
const penuh = { j1: { a: 1, b: 1 }, j2: { a: 1, b: 1 } };
const terisi = (lain = {}) => blok({ absensi_sudah_diisi: true, ...lain });
const berjurnal = (lain = {}) => terisi({ jurnal_sudah_diisi: true, jurnal_id: 'u', ...lain });
const dengan = (s, lain = {}) => { s.jurnalRinci.u = { ...jurnalTersimpan({ materi: 'Lama' }), ...lain }; return s; };
const JADWAL_HILANG = () => galat(404, { message: 'Jadwal pelajaran tidak ditemukan' });
const BARIS_HILANG = () => galat(404, { message: 'Sebagian absensi_mapel_id tidak ditemukan atau tidak berhak.' });
const JURNAL_HILANG = () => galat(404, { message: 'Jurnal tidak ditemukan' });
const hitungRoster = (s) => {
  const hitung = { n: 0 };
  const asli = s.api.roster;
  s.api.roster = (jam) => { hitung.n += 1; return asli(jam); };
  return hitung;
};

describe('HARUS 1: data murid dilepas bila hak kelas tidak lagi ada', () => {
  it('PUT absensi 404 dan kelas tidak lagi milik akun: layar dilepas', async () => {
    const s = serverTiruan({ isi: penuh });
    const r = await layar(s, berjurnal());
    r.pilih('a', 'S');
    s.tolak['absensi-mapel/update'] = () => {
      s.tolak['absensi-mapel/roster'] = JADWAL_HILANG;
      s.tolak['absensi-mapel/id-list'] = JADWAL_HILANG;
      return BARIS_HILANG();
    };
    await r.jalankan(() => r.a().simpanPerubahan());
    assert.equal(r.dilepas(), true);
    assert.equal(r.a(), undefined);
  });

  it('PUT absensi 404 tetapi kelas masih milik akun: data dimuat ulang dan isian tetap', async () => {
    const s = serverTiruan({ isi: penuh });
    const r = await layar(s, berjurnal());
    const roster = hitungRoster(s);
    r.pilih('a', 'S');
    s.tolak['absensi-mapel/update'] = () => BARIS_HILANG();
    await r.jalankan(() => r.a().simpanPerubahan());
    assert.equal(roster.n, 1);
    assert.equal(r.dilepas(), false);
    assert.equal(r.a().kotor, true);
  });

  it('hak belum bisa dipastikan: daftar murid ditahan sampai terkonfirmasi', async () => {
    const s = serverTiruan({ isi: penuh });
    const r = await layar(s, berjurnal());
    r.pilih('a', 'S');
    s.tolak['absensi-mapel/update'] = () => BARIS_HILANG();
    s.tolak['absensi-mapel/roster'] = () => galat(500);
    await r.jalankan(() => r.a().simpanPerubahan());
    assert.equal(r.a(), undefined);
    assert.equal(r.dilepas(), false);
    const tahan = cariNama(r.nilai(), 'GalatKp');
    assert.match(tahan.props.judul, /Akses kelas belum bisa dipastikan/);
    delete s.tolak['absensi-mapel/roster'];
    await r.jalankan(() => tahan.props.onUlang());
    assert.equal(r.a().kotor, true);
  });

  it('GET detail jurnal 404 sesudah penugasan dicabut: layar dilepas, daftar lama tidak terbuka lagi', async () => {
    const s = dengan(serverTiruan({ isi: penuh }));
    const r = await layar(s, berjurnal());
    s.tolak['jurnal-harian/u'] = JURNAL_HILANG;
    s.tolak['absensi-mapel/roster'] = JADWAL_HILANG;
    await r.tab('Jurnal');
    await r.tunggu();
    assert.equal(r.dilepas(), true);
  });

  it('GET detail jurnal 404 tetapi kelas masih milik akun: tidak dilepas', async () => {
    const s = dengan(serverTiruan({ isi: penuh }));
    const r = await layar(s, berjurnal());
    s.tolak['jurnal-harian/u'] = JURNAL_HILANG;
    await r.tab('Jurnal');
    await r.tunggu();
    assert.equal(r.dilepas(), false);
    assert.ok(r.j());
  });

  it('PUT jurnal 404 dan POST jurnal 404 jadwal: hak kelas diperiksa', async () => {
    const s = dengan(serverTiruan({ isi: penuh }));
    const r = await layar(s, berjurnal());
    await r.tab('Jurnal');
    r.j().ubah({ materi: 'Baru' });
    r.gambar();
    s.api.ubahJurnal = async () => { s.tolak['absensi-mapel/roster'] = JADWAL_HILANG; throw JURNAL_HILANG(); };
    await r.jalankan(() => r.j().simpan());
    assert.equal(r.dilepas(), true);

    const s2 = serverTiruan({ isi: penuh });
    const r2 = await layar(s2, terisi());
    r2.j().ubah({ materi: 'Baru' });
    r2.gambar();
    s2.tolak['jurnal-harian/submit'] = () => { s2.tolak['absensi-mapel/roster'] = JADWAL_HILANG; return JADWAL_HILANG(); };
    await r2.jalankan(() => r2.j().simpan());
    assert.equal(r2.dilepas(), true);
  });

  it('pilihan 404 jurnal buatan pengganti tidak dianggap pencabutan', async () => {
    const s = dengan(serverTiruan({ isi: penuh }));
    const r = await layar(s, berjurnal());
    const roster = hitungRoster(s);
    s.tolak['jurnal-harian/pilihan'] = JADWAL_HILANG;
    await r.tab('Jurnal');
    assert.equal(roster.n, 0);
    assert.equal(r.dilepas(), false);
  });
});

describe('HARUS 2: catatan yang lebih baru tidak tertimpa', () => {
  const tolakBeda = (s) => ({ sebelumnya, entries }) => {
    const beda = entries.some((e) => {
      const [jam, id] = e.absensi_mapel_id.split(':');
      const lihat = sebelumnya.find((x) => x.siswa_id === id);
      return lihat && 'catatan' in lihat && (lihat.catatan || '') !== (s.baris[jam][id].catatan || '');
    });
    return beda ? galat(409, { kode: 'ABSENSI_BERBEDA', msg: 'Absensi murid sudah diubah di tempat lain sejak daftar dimuat. Muat ulang daftar.' }) : null;
  };

  it('catatan dikirim sebagai prasyarat, dan penolakannya tampil di daftar beda tanpa menimpa', async () => {
    const s = serverTiruan({ isi: penuh });
    const r = await layar(s, berjurnal());
    r.a().tulisCatatan(r.a().murid[0], 'dari web');
    r.gambar();
    s.tolak['absensi-mapel/update'] = tolakBeda(s);
    s.saat['absensi-mapel/update'] = () => { s.baris.j2.a.catatan = 'dari ponsel'; };
    await r.jalankan(() => r.a().simpanPerubahan());
    assert.equal(s.baris.j2.a.catatan, 'dari ponsel');
    assert.deepEqual(r.a().selisih.map((x) => [x.id, x.jam.map((j) => [j.ke, j.kini])]), [['a', [[2, 'Hadir, catatan: dari ponsel']]]]);
  });

  it('catatan tersimpan ikut dibandingkan hanya bagi murid yang catatannya ditulis', async () => {
    const s = serverTiruan({ isi: { j1: { a: { status: 1, catatan: 'x' }, b: 1 }, j2: { a: { status: 1, catatan: 'x' }, b: 1 } } });
    const r = await layar(s, berjurnal());
    r.a().tulisCatatan(r.a().murid[0], 'baru');
    r.pilih('b', 'S');
    await r.jalankan(() => r.a().simpanPerubahan());
    assert.deepEqual(tulisan(s, 'update').map((x) => x.sebelumnya), [[
      { siswa_id: 'a', status_kehadiran_id: 1, catatan: 'x' }, { siswa_id: 'b', status_kehadiran_id: 1 },
    ]]);
  });

  it('catatan berbeda antar jam dikirim terpisah per jam', async () => {
    const s = serverTiruan({ isi: { j1: { a: { status: 1, catatan: 'satu' }, b: 1 }, j2: { a: { status: 1, catatan: 'dua' }, b: 1 } } });
    const r = await layar(s, berjurnal());
    r.a().tulisCatatan(r.a().murid[0], 'baru');
    r.gambar();
    await r.jalankan(() => r.a().simpanPerubahan());
    assert.deepEqual(tulisan(s, 'update').map((x) => x.sebelumnya[0].catatan), ['satu', 'dua']);
  });
});

describe('HARUS 3: versi jurnal', () => {
  const siap = async (rinci) => {
    const s = dengan(serverTiruan({ isi: penuh }), rinci);
    const r = await layar(s, berjurnal());
    await r.tab('Jurnal');
    r.j().ubah({ materi: 'Baru' });
    r.gambar();
    return { s, r };
  };

  it('PUT membawa versi dari GET detail terakhir', async () => {
    const { s, r } = await siap({ versi: 'v1' });
    s.jurnalRinci.u.versi = 'v2';
    await r.jalankan(() => r.j().simpan());
    assert.equal(tulisan(s, 'ubahJurnal')[0].versi, 'v2');
  });

  it('server lama tanpa versi: PUT tanpa bidang itu', async () => {
    const { s, r } = await siap({});
    await r.jalankan(() => r.j().simpan());
    assert.equal('versi' in tulisan(s, 'ubahJurnal')[0], false);
  });

  it('409 JURNAL_BERBEDA: tidak ada yang ditimpa, yang tersimpan ditunjukkan, simpan ulang harus diketuk', async () => {
    const { s, r } = await siap({ versi: 'v1' });
    s.tolak['jurnal-harian/u'] = (badan) => {
      if (!badan || badan.versi !== 'v1') return null;
      s.jurnalRinci.u = { ...s.jurnalRinci.u, materi: 'Dari ponsel', versi: 'v2' };
      return galat(409, { kode: 'JURNAL_BERBEDA', msg: 'Jurnal ini sudah diubah di tempat lain sejak dibuka.' });
    };
    await r.jalankan(() => r.j().simpan());
    assert.equal(tulisan(s, 'ubahJurnal').length, 0);
    assert.deepEqual(r.j().selisih, ['materi']);
    assert.equal(r.j().awal.materi, 'Dari ponsel');
    assert.equal(r.j().isi.materi, 'Baru');
    assert.match(r.j().hasil.pesan, /diubah di tempat lain/);
    await r.jalankan(() => r.j().simpan());
    assert.equal(tulisan(s, 'ubahJurnal')[0].versi, 'v2');
  });
});

describe('HARUS 4: sasaran kiriman tidak meluas diam-diam', () => {
  const BERUBAH = (ids) => galat(409, {
    kode: 'BLOK_BERUBAH', jadwal_ids: ids, msg: 'Susunan jam blok ini berubah sejak jadwal dimuat. Tidak ada yang disimpan; muat ulang jadwal.',
  });
  const tiga = { id: 'j1', jadwal_ids: ['j1', 'j2', 'j3'] };

  it('isian blok membawa jam yang tampil; jam yang baru ada di server tidak ikut', async () => {
    const s = serverTiruan();
    const r = await layar(s);
    s.blokIds = ['j1', 'j2'];
    r.semuaHadir();
    await r.jalankan(() => r.a().kirimPertama());
    assert.deepEqual(tulisan(s, 'submit')[0].jadwal_ids, ['j1', 'j2']);

    const s2 = serverTiruan();
    s2.blokIds = ['j1', 'j2', 'j3'];
    const r2 = await layar(s2);
    s2.tolak['absensi-mapel/submit'] = (b) => (b.jadwal_ids?.length === 3 ? null : BERUBAH(['j1', 'j2', 'j3']));
    r2.semuaHadir();
    await r2.jalankan(() => r2.a().kirimPertama());
    assert.equal(tulisan(s2, 'submit').length, 0);
    assert.equal(r2.muat.length, 1);
    assert.match(r2.a().hasil.pesan, /Susunan jam blok ini berubah.*periksa jamnya/);
    assert.equal(r2.a().kotor, true);
    r2.ganti({ blok: blok(tiga) });
    await r2.tunggu();
    await r2.jalankan(() => r2.a().kirimPertama());
    assert.deepEqual(tulisan(s2, 'submit')[0].jadwal_ids, ['j1', 'j2', 'j3']);
  });

  it('jurnal blok membawa jam sasaran dan menyebutnya sebelum dikirim', async () => {
    const s = serverTiruan({ isi: penuh });
    const r = await layar(s, terisi());
    assert.match(r.teks(), /Jurnal ini akan disimpan untuk jam ke 1, 2\./);
    r.j().ubah({ materi: 'Baru' });
    r.gambar();
    await r.jalankan(() => r.j().simpan());
    assert.deepEqual(tulisan(s, 'kirimJurnal')[0].jadwal_ids, ['j1', 'j2']);
  });

  it('jurnal ditolak BLOK_BERUBAH karena jam bertambah: isian tetap dapat dikirim sesudah jamnya disebut', async () => {
    const s = serverTiruan({ isi: penuh });
    const r = await layar(s, terisi());
    s.tolak['jurnal-harian/submit'] = (b) => (b.jadwal_ids.length === 3 ? null : BERUBAH(['j1', 'j2', 'j3']));
    r.j().ubah({ materi: 'Baru' });
    r.gambar();
    await r.jalankan(() => r.j().simpan());
    assert.equal(r.muat.length, 1);
    assert.match(r.j().hasil.pesan, /Susunan jam blok ini berubah/);
    r.ganti({ blok: terisi(tiga) });
    await r.tunggu();
    assert.equal(r.j().tertunda, null);
    assert.equal(r.j().isi.materi, 'Baru');
    assert.match(r.teks(), /Jurnal ini akan disimpan untuk jam ke 1, 2, 3\./);
    await r.jalankan(() => r.j().simpan());
    assert.deepEqual(tulisan(s, 'kirimJurnal')[0].jadwal_ids, ['j1', 'j2', 'j3']);
  });

  it('jurnal ditolak BLOK_BERUBAH karena server menyasar lebih sedikit: jamnya disebut, lalu dikirim atas ketukan guru', async () => {
    const s = serverTiruan({ isi: penuh });
    const r = await layar(s, terisi());
    s.tolak['jurnal-harian/submit'] = (b) => (b.jadwal_ids.length === 1 ? null : BERUBAH(['j1']));
    r.j().ubah({ materi: 'Baru' });
    r.gambar();
    await r.jalankan(() => r.j().simpan());
    assert.equal(tulisan(s, 'kirimJurnal').length, 0);
    assert.match(r.teks(), /Jurnal ini akan disimpan untuk jam ke 1\./);
    await r.jalankan(() => r.j().simpan());
    assert.deepEqual(tulisan(s, 'kirimJurnal')[0].jadwal_ids, ['j1']);
  });

  it('sesudah melengkapi jam 2 dan 3, jurnal blok menyebut bahwa jam 1 ikut', async () => {
    const s = serverTiruan({ isi: { j1: { a: 1, b: 1 } } });
    s.blokIds = ['j1', 'j2', 'j3'];
    const r = await layar(s, terisi(tiga));
    await r.tab('Absensi murid');
    r.a().gantiMode('masuk', ['j2', 'j3']);
    r.gambar();
    await r.tunggu();
    r.semuaHadir();
    await r.jalankan(() => r.a().kirimPertama());
    await r.tab('Jurnal');
    assert.match(r.teks(), /Jurnal ini akan disimpan untuk jam ke 1, 2, 3\. Termasuk jam ke 1, yang tidak diisi barusan\./);
  });
});

describe('SEDANG: server tanpa keadaan per jam, semua sasaran ditolak bukan KBM', () => {
  it('tidak dinyatakan tersimpan sebagian dan draf tidak dibuang', async () => {
    const s = serverTiruan({ isi: { j1: { a: 1, b: 1 } } });
    const r = await layar(s, terisi());
    await r.tab('Absensi murid');
    r.a().gantiMode('masuk', ['j2']);
    r.gambar();
    await r.tunggu();
    s.tolak['absensi-mapel/submit'] = () => galat(409, { kode: 'JAM_BUKAN_KBM', message: 'Jam ini bukan jam KBM.' });
    r.semuaHadir();
    await r.jalankan(() => r.a().kirimPertama());
    await r.jalankan(() => r.a().kirimPertama());
    assert.equal(r.a().mode, 'masuk');
    assert.equal(r.a().kotor, true);
    assert.doesNotMatch(r.a().hasil?.pesan ?? '', /tersimpan sebagian/);
    assert.ok(r.a().tertutupKarena);
  });
});

describe('RINGAN: kegiatan jurnal buatan pengganti tetap terbaca', () => {
  it('panel menampilkan kegiatan tersimpan walau daftar pilihan tidak terbaca', async () => {
    const s = serverTiruan({ isi: penuh });
    s.jurnalRinci.u = jurnalTersimpan({ materi: 'Lama', kegiatan: ['diskusi', 'lainnya'] });
    s.jurnalRinci.u.pilihan.kegiatan_lainnya = 'Kunjungan';
    const r = await layar(s, berjurnal());
    s.tolak['jurnal-harian/pilihan'] = JADWAL_HILANG;
    await r.tab('Jurnal');
    const teks = teksPohon(gambar(m.jurnal.default, { j: r.j(), edit: true }));
    assert.match(teks, /Kegiatan tersimpan: Diskusi, Lainnya \(Kunjungan\)/);
  });
});

// Tinjauan atas a9248c4f.
const jamSatuTerisi = () => blok({ absensi_sudah_diisi: true, jam: [jamKe(1, { absensi_sudah_diisi: true }), jamKe(2)] });
const tombolPanel = (r, teks) => cariSemua(gambar(m.absensi.default, { a: r.a() }), (e) => e.type === 'button' && teksPohon(e) === teks)[0];

describe('a9248c4f H1: Simpan murid lain memakai sasaran jam kiriman pertama', () => {
  const tabrak = async (s, b = jamSatuTerisi()) => {
    const r = await layar(s, b);
    r.semuaHadir();
    s.baris.j2.a = { status: 2, catatan: null };
    s.tolak['absensi-mapel/submit'] = () => galat(409, {
      message: 'Absensi sudah diisi dengan data berbeda.', kode: 'ABSENSI_SUDAH_BERBEDA',
      konflik: [{ jadwal_pelajaran_id: 'j2', siswa_id: 'a' }],
    });
    await r.jalankan(() => r.a().kirimPertama());
    delete s.tolak['absensi-mapel/submit'];
    s.tulis.length = 0;
    return r;
  };

  it('jam yang sudah berisi tidak ikut ditulis, juga untuk murid yang belum punya baris di sana', async () => {
    const s = serverTiruan({ isi: { j1: { a: 1 } } });
    const r = await tabrak(s);
    await r.jalankan(() => r.a().simpanSisanya());
    assert.deepEqual(tulisan(s, 'submit').map((b) => [b.jadwal_pelajaran_id, b.entries.map((e) => e.siswa_id)]), [['j2', ['b']]]);
    assert.equal(s.baris.j1.b, undefined);
  });

  it('daftar yang berbeda sesudahnya tidak menyebut jam di luar sasaran', async () => {
    const s = serverTiruan({ isi: { j1: { a: 2 } } });
    const r = await tabrak(s);
    await r.jalankan(() => r.a().simpanSisanya());
    assert.deepEqual(r.a().beda.map((b) => [b.id, b.jam.map((j) => j.ke)]), [['a', [2]]]);
  });
});

describe('a9248c4f H2: 404 pilihan jurnal baru memeriksa hak kelas', () => {
  const PILIHAN = 'jurnal-harian/pilihan';
  const bukaJurnal = async (s, b) => {
    const r = await layar(s, b);
    const roster = hitungRoster(s);
    s.tolak[PILIHAN] = JADWAL_HILANG;
    return { r, roster };
  };

  it('penugasan dicabut: layar dilepas', async () => {
    const s = serverTiruan({ isi: { j1: { a: 3, b: 1 } } });
    const { r, roster } = await bukaJurnal(s, jamSatuTerisi());
    s.tolak['absensi-mapel/roster'] = JADWAL_HILANG;
    s.tolak['absensi-mapel/id-list'] = JADWAL_HILANG;
    await r.tab('Jurnal');
    await r.tunggu();
    assert.equal(r.dilepas(), true);
    assert.equal(r.a(), undefined);
    assert.equal(roster.n, 0); // ditolak sebelum sampai ke daftar murid
  });

  it('kelas masih milik akun (pembatasan pilihan jam rekan): daftar murid tetap ada', async () => {
    const s = serverTiruan({ isi: { j1: { a: 3, b: 1 } } });
    const { r, roster } = await bukaJurnal(s, jamSatuTerisi());
    await r.tab('Jurnal');
    await r.tunggu();
    assert.equal(roster.n, 1);
    assert.equal(r.dilepas(), false);
    await r.tab('Absensi murid');
    assert.ok(r.a().murid.length > 0);
  });

  it('jurnal yang sudah ada: 404 pilihan bukan tanda pencabutan', async () => {
    const s = dengan(serverTiruan({ isi: penuh }));
    const { r, roster } = await bukaJurnal(s, berjurnal());
    await r.tab('Jurnal');
    await r.tunggu();
    assert.equal(roster.n, 0);
    assert.equal(r.dilepas(), false);
    assert.equal(r.j().pilihanTerkunci, true);
  });
});

describe('a9248c4f SEDANG: seluruh jam pelengkap ditolak bukan KBM', () => {
  it('tombol kembali ke jam yang sudah diisi dan Batalkan perubahan tetap ada', async () => {
    const s = serverTiruan({ isi: { j1: { a: 1, b: 1 } } });
    const r = await layar(s, berjurnal());
    r.a().gantiMode('masuk', ['j2']);
    await r.tunggu();
    r.semuaHadir();
    s.tolak['absensi-mapel/submit'] = () => galat(409, { kode: 'JAM_BUKAN_KBM', message: 'Jam ini bukan jam KBM.' });
    await r.jalankan(() => r.a().kirimPertama());
    assert.ok(r.a().tertutupKarena);
    assert.equal(tombolPanel(r, 'Lihat jam yang sudah diisi').props.disabled, true); // isian belum dikirim
    tombolPanel(r, 'Batalkan perubahan').props.onClick();
    r.gambar();
    const kembali = tombolPanel(r, 'Lihat jam yang sudah diisi');
    assert.equal(kembali.props.disabled, false);
    kembali.props.onClick();
    await r.tunggu();
    assert.equal(r.a().mode, 'ubah');
    assert.equal(s.tulis.filter(([x]) => x !== 'submit').length, 0);
  });
});
