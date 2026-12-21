// Layar isi guru asal pada blok sebagian jam digantikan (perbaikan B2): formulir hanya untuk jam sah, kiriman tanpa
// `jadwal_ids` blok, jam digantikan tidak pernah ditulis, dan jalur 409 BLOK_BERUBAH dan SESI_DIGANTIKAN. Semua nama karangan.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon,
} from '../../../utils/ujiKomponen.js';
import { galat, pasang, serverTiruan } from './ujiServer.js';
import {
  PESAN_BLOK_BERUBAH_TERSIMPAN, PESAN_BLOK_DIGANTIKAN, PESAN_BLOK_SEBAGIAN, pesanBlokDigantikan, pesanBlokSebagian,
} from './galatIsi.js';
import {
  GANTI, blokNyata, jam, jamGanti,
} from '../piket/jamSahUji.js';

let m;
before(async () => {
  globalThis.window = Object.assign(new EventTarget(), {
    location: { href: 'http://web.tiruan/x', origin: 'http://web.tiruan', pathname: '/x' },
    history: { length: 3, state: null, pushState: () => {}, back: () => {}, go: () => {} },
  });
  globalThis.document = new EventTarget();
  m = await muatModulUji(
    {
      halaman: 'src/views/apps/guru-sekolah/IsiAbsensiPage.jsx', absensi: 'src/apps/guru-sekolah/isi-absensi/PanelAbsensi.jsx',
      jurnal: 'src/apps/guru-sekolah/isi-absensi/PanelJurnal.jsx',
    },
    { tiruan: { 'utils/axiosInstance$': 'module.exports = new Proxy({}, { get: (_, k) => (...a) => globalThis.__klien[k](...a) });' } },
  );
});

/** Server tiruan dengan roster yang menolak jam digantikan (409 SESI_DIGANTIKAN) dan mencatat jam yang dibaca. */
const serverSebagian = (sah, opsi = {}) => {
  const s = serverTiruan(opsi);
  s.blokIds = sah;
  s.rosterDibaca = [];
  const roster = s.api.roster;
  s.api.roster = async (jamId, ...a) => {
    s.rosterDibaca.push(jamId);
    if (!sah.includes(jamId)) throw galat(409, { kode: 'SESI_DIGANTIKAN', message: 'Sesi ini sudah digantikan oleh guru lain' });
    return roster(jamId, ...a);
  };
  return s;
};

const layar = async (s, b) => {
  globalThis.__klien = s.klien;
  const muat = [];
  const r = pasang(m.halaman.LayarSesi, { blok: b, tanggal: '2026-12-16', userId: 7, onMuatJadwal: () => muat.push(1) });
  await r.tunggu();
  const a = () => cariNama(r.nilai(), 'PanelAbsensi')?.props.a;
  const j = () => cariNama(r.nilai(), 'PanelJurnal')?.props.j;
  const tombol = (teks) => cariSemua(r.nilai(), (e) => e.type === 'button' && teksPohon(e) === teks)[0];
  const buka = async (teks) => { tombol(teks).props.onClick(); r.gambar(); await r.tunggu(); };
  const jalankan = async (fn) => { await fn(); await r.tunggu(); };
  const catatan = () => cariSemua(r.nilai(), (e) => e.props.className === 'gp-note mute').map(teksPohon);
  const semuaHadir = () => { a().semuaHadir(false); r.gambar(); };
  return {
    ...r, a, j, tombol, buka, jalankan, catatan, semuaHadir, muat,
  };
};
const tulisan = (s, jenis) => s.tulis.filter(([x]) => x === jenis).map(([, badan]) => badan);
const tutup = { bisa_diisi: false, bisa_diisi_absensi: false, bisa_diisi_jurnal: false };

describe('layar: J1 sah, J2 digantikan (payload nyata)', () => {
  it('mode awal mengisi; hanya roster J1; keterangan tidak lagi menyebut seluruh sesi hanya baca', async () => {
    const s = serverSebagian(['j1']);
    const r = await layar(s, blokNyata());
    assert.ok(r.a(), 'formulir absensi tampil');
    assert.equal(r.a().bacaSaja, '');
    assert.equal(r.a().digantikan, false);
    assert.deepEqual(r.a().jamIds, ['j1']);
    assert.deepEqual([...new Set(s.rosterDibaca)], ['j1'], 'jam digantikan tidak pernah dibaca');
    assert.deepEqual(r.catatan(), ['Digantikan Bayu Nugraha, S.Pd. pada jam ke 2. Jam yang digantikan hanya dapat dilihat. Absensi dan jurnal diisi untuk jam ke 1.']);
    assert.doesNotMatch(r.catatan().join(' '), /Sesi ini digantikan oleh/);
  });

  it('kiriman: jadwal_pelajaran_id J1, tanpa jadwal_ids, hanya jam sah ditulis', async () => {
    const s = serverSebagian(['j1']);
    const r = await layar(s, blokNyata());
    r.semuaHadir();
    await r.jalankan(() => r.a().kirimPertama());
    const [badan] = tulisan(s, 'submit');
    assert.equal(tulisan(s, 'submit').length, 1);
    assert.equal(badan.jadwal_pelajaran_id, 'j1');
    assert.equal('jadwal_ids' in badan, false, 'tanpa jadwal_ids blok');
    assert.deepEqual(Object.keys(s.baris.j2), [], 'jam digantikan tidak ditulis');
    assert.ok(cariNama(r.nilai(), 'PanelJurnal'), 'lanjut ke jurnal jam sah');
  });

  it('jurnal sesudah absensi: kiriman tanpa jadwal_ids dan sasaran J1', async () => {
    const s = serverSebagian(['j1']);
    const r = await layar(s, blokNyata());
    r.semuaHadir();
    await r.jalankan(() => r.a().kirimPertama());
    r.j().ubah({ materi: 'Materi baru' });
    r.gambar();
    await r.jalankan(() => r.j().simpan());
    const [badan] = tulisan(s, 'kirimJurnal');
    assert.equal(badan.jadwal_pelajaran_id, 'j1');
    assert.equal('jadwal_ids' in badan, false);
    assert.deepEqual(Object.keys(s.baris.j2), []);
  });

  it('absensi jam sah sudah terisi: mode ubah hanya membaca id-list J1 dan menulis J1', async () => {
    const s = serverSebagian(['j1'], { isi: { j1: { a: 1, b: 1 } } });
    const idList = [];
    const asli = s.api.idList;
    s.api.idList = async (jamId) => { idList.push(jamId); return asli(jamId); };
    const b = blokNyata({ absensi_sudah_diisi: true, jam: [jam(1, { absensi_sudah_diisi: true }), jamGanti(2)] });
    const r = await layar(s, b);
    await r.buka('Absensi murid');
    assert.equal(r.a().mode, 'ubah');
    assert.deepEqual([...new Set(idList)], ['j1']);
    r.a().pilih(r.a().murid[0], 'S');
    r.gambar();
    await r.jalankan(() => r.a().simpanPerubahan());
    assert.equal(tulisan(s, 'update').length, 1);
    assert.match(tulisan(s, 'update')[0].entries[0].absensi_mapel_id, /^j1:/);
  });

  it('jam digantikan tidak punya tombol simpan sendiri: pilihan jam hanya jam sah', async () => {
    const s = serverSebagian(['j1']);
    const r = await layar(s, blokNyata());
    assert.deepEqual(r.a().pilihanJam, ['j1']);
    assert.deepEqual(r.a().sasaran, ['j1']);
  });
});

describe('layar: J1 digantikan, J2 sah', () => {
  it('sasaran roster dan POST adalah J2, bukan blok.id', async () => {
    const s = serverSebagian(['j2']);
    const b = blokNyata({ jam: [jamGanti(1), jam(2)], penggantian: { ...GANTI, jadwal_ids: ['j1'] } });
    const r = await layar(s, b);
    assert.ok(r.a());
    assert.deepEqual([...new Set(s.rosterDibaca)], ['j2']);
    assert.match(r.catatan()[0], /pada jam ke 1\..*untuk jam ke 2\.$/);
    r.semuaHadir();
    await r.jalankan(() => r.a().kirimPertama());
    const [badan] = tulisan(s, 'submit');
    assert.equal(badan.jadwal_pelajaran_id, 'j2');
    assert.equal('jadwal_ids' in badan, false);
    assert.deepEqual(Object.keys(s.baris.j1), []);
  });

  it('jurnal sasaran J2', async () => {
    const s = serverSebagian(['j2']);
    const b = blokNyata({ jam: [jamGanti(1), jam(2)], penggantian: { ...GANTI, jadwal_ids: ['j1'] } });
    const r = await layar(s, b);
    r.semuaHadir();
    await r.jalankan(() => r.a().kirimPertama());
    r.j().ubah({ materi: 'Baru' });
    r.gambar();
    await r.jalankan(() => r.j().simpan());
    assert.equal(tulisan(s, 'kirimJurnal')[0].jadwal_pelajaran_id, 'j2');
    assert.equal('jadwal_ids' in tulisan(s, 'kirimJurnal')[0], false);
  });
});

describe('layar: tiga jam, jam tengah digantikan', () => {
  const tiga = () => blokNyata({
    jadwal_ids: ['j1', 'j2', 'j3'], jumlah_jam: 3, jam: [jam(1), jamGanti(2), jam(3)], penggantian: { ...GANTI, jadwal_ids: ['j2'] },
  });
  it('himpunan jam dari meta.block_ids roster (J1 dan J3); satu kiriman tanpa jadwal_ids; J2 tidak ditulis', async () => {
    const s = serverSebagian(['j1', 'j3']);
    const r = await layar(s, tiga());
    assert.deepEqual(r.a().jamIds, ['j1', 'j3']);
    assert.match(r.catatan()[0], /pada jam ke 2\..*untuk jam ke 1, 3\.$/);
    r.semuaHadir();
    await r.jalankan(() => r.a().kirimPertama());
    const kirim = tulisan(s, 'submit');
    assert.equal(kirim.length, 1);
    assert.equal(kirim[0].jadwal_pelajaran_id, 'j1');
    assert.equal('jadwal_ids' in kirim[0], false);
    assert.deepEqual(Object.keys(s.baris.j2), []);
    assert.deepEqual(Object.keys(s.baris.j1).length > 0 && Object.keys(s.baris.j3).length > 0, true);
  });

  it('roster yang masih menyebut jam digantikan dipersempit ke jam sah', async () => {
    const s = serverSebagian(['j1', 'j3']);
    s.blokIds = ['j1', 'j2', 'j3'];
    const r = await layar(s, tiga());
    assert.deepEqual(r.a().jamIds, ['j1', 'j3']);
  });
});

describe('layar: dua kelompok', () => {
  it('jam sisa J3 diisi; kiriman J3 tanpa jadwal_ids', async () => {
    const kedua = { ...GANTI, kelompok_id: 'k2', pihak_lain: { pegawai_id: 3, nama: 'Citra' } };
    const s = serverSebagian(['j3']);
    const b = blokNyata({
      jadwal_ids: ['j1', 'j2', 'j3'], jumlah_jam: 3, jam: [jamGanti(1), jamGanti(2, { penggantian: kedua }), jam(3)],
      penggantian: { peran: 'DIGANTIKAN', kelompok_id: null, pihak_lain: null, jadwal_ids: ['j1', 'j2'] },
    });
    const r = await layar(s, b);
    assert.match(r.catatan()[0], /^Digantikan Bayu Nugraha, S\.Pd\. pada jam ke 1; Citra pada jam ke 2\./);
    r.semuaHadir();
    await r.jalankan(() => r.a().kirimPertama());
    assert.deepEqual(tulisan(s, 'submit').map((x) => [x.jadwal_pelajaran_id, 'jadwal_ids' in x]), [['j3', false]]);
  });
});

describe('layar: tetap hanya baca', () => {
  const hanyaBaca = async (b, catatanCocok) => {
    const s = serverSebagian([]);
    const r = await layar(s, b);
    assert.equal(r.a(), undefined, 'tanpa formulir absensi');
    assert.equal(cariNama(r.nilai(), 'Kosong').props.pesan, 'Sesi ini digantikan guru lain.');
    assert.match(r.catatan()[0], catatanCocok);
    assert.deepEqual(s.tulis, []);
    assert.deepEqual(s.rosterDibaca, []);
  };
  const seluruh = { ...GANTI, jadwal_ids: ['j1', 'j2'] };

  it('blok seluruhnya digantikan', async () => {
    await hanyaBaca(blokNyata({ jam: [jamGanti(1), jamGanti(2)], penggantian: seluruh }), /^Sesi ini digantikan oleh Bayu Nugraha, S\.Pd\. Absensi dan jurnal hanya dapat dilihat\.$/);
  });

  it('server lama: penggantian tanpa jadwal_ids', async () => {
    await hanyaBaca(blokNyata({ penggantian: GANTI }), /Sesi ini digantikan oleh .*hanya dapat dilihat/);
  });

  it('data meragukan: id di luar blok, id ganda, jam[] tidak ada, jam[] bertentangan', async () => {
    const lama = { ...GANTI };
    for (const b of [
      blokNyata({ penggantian: { ...lama, jadwal_ids: ['j2', 'jx'] } }),
      blokNyata({ penggantian: { ...lama, jadwal_ids: ['j2', 'j2'] } }),
      blokNyata({ penggantian: { ...lama, jadwal_ids: ['j2'] }, jam: undefined }),
      blokNyata({ penggantian: { ...lama, jadwal_ids: ['j2'] }, jam: [jamGanti(1), jamGanti(2)] }),
    ]) await hanyaBaca(b, /hanya dapat dilihat/);
  });

  it('jam sah tidak dapat diisi (belum mulai atau lewat batas): tidak ada formulir, tidak ada tulisan', async () => {
    const s = serverSebagian([]);
    const r = await layar(s, blokNyata({ jam: [jam(1, tutup), jamGanti(2)] }));
    assert.equal(r.a(), undefined);
    assert.deepEqual(s.tulis, []);
    assert.deepEqual(s.rosterDibaca, []);
  });

  it('isian pengganti pada jam digantikan, jam sah belum dapat diisi: tampil hanya baca seperti sebelumnya', async () => {
    const s = serverSebagian([], { isi: { j1: { a: 1, b: 1 } } });
    const b = blokNyata({
      keadaan: 'selesai', absensi_sudah_diisi: true, jam: [jamGanti(1, { absensi_sudah_diisi: true }), jam(2, tutup)],
      penggantian: { ...GANTI, jadwal_ids: ['j1'] },
    });
    const r = await layar(s, b);
    assert.ok(r.a().bacaSaja);
    assert.equal(r.a().digantikan, true);
    assert.match(r.catatan()[0], /hanya dapat dilihat/);
  });
});

describe('layar: tanpa penggantian tidak berubah', () => {
  it('blok biasa tetap memakai jadwal_ids seluruh blok', async () => {
    const s = serverTiruan();
    globalThis.__klien = s.klien;
    const r = await layar(s, blokNyata({ penggantian: undefined, jam: [jam(1), jam(2)] }));
    r.semuaHadir();
    await r.jalankan(() => r.a().kirimPertama());
    assert.deepEqual(tulisan(s, 'submit')[0].jadwal_ids, ['j1', 'j2']);
    assert.deepEqual(r.catatan(), []);
  });
});

describe('layar: 409 pada blok sebagian', () => {
  const BERUBAH = () => galat(409, {
    kode: 'BLOK_BERUBAH', jadwal_ids: ['j1'], message: 'Susunan jam blok ini berubah sejak jadwal dimuat. Tidak ada yang disimpan; muat ulang jadwal.',
  });
  const DIGANTIKAN = () => galat(409, { kode: 'SESI_DIGANTIKAN', message: 'Sesi ini sudah digantikan oleh guru lain' });
  const polos = () => blokNyata({ penggantian: undefined, jam: [jam(1), jam(2)] });
  const seluruh = () => blokNyata({ jam: [jamGanti(1), jamGanti(2)], penggantian: { ...GANTI, jadwal_ids: ['j1', 'j2'] } });

  for (const [nama, galatTulis, kode] of [['BLOK_BERUBAH', BERUBAH, 'blokBerubah'], ['SESI_DIGANTIKAN', DIGANTIKAN, 'digantikan']]) {
    it(`${nama} lalu jadwal menunjukkan J1 sah: formulir J1, pesan netral, draf dibuang, kirim ulang tanpa jadwal_ids`, async () => {
      const s = serverTiruan();
      let tolak = true;
      s.tolak['absensi-mapel/submit'] = (b) => (tolak && b.jadwal_ids ? galatTulis() : null);
      const r = await layar(s, polos());
      r.semuaHadir();
      assert.equal(r.a().kotor, true);
      await r.jalankan(() => r.a().kirimPertama());
      assert.equal(r.muat.length >= 1, true, 'jadwal dimuat ulang');
      assert.equal(r.a().hasil[kode], true);
      // Jadwal baru: J2 kini digantikan, roster J1 hanya J1.
      tolak = false;
      s.blokIds = ['j1'];
      r.ganti({ blok: blokNyata() });
      await r.tunggu();
      assert.equal(r.a().bacaSaja, '', 'bukan lagi hanya baca');
      assert.equal(r.a().kotor, false, 'draf dibuang');
      assert.equal(r.a().hasil.pesan, PESAN_BLOK_SEBAGIAN.absensi);
      assert.doesNotMatch(r.a().hasil.pesan, /simpan lagi|periksa jamnya|\bAnda\b|—/i);
      assert.deepEqual(r.a().jamIds, ['j1']);
      r.semuaHadir();
      await r.jalankan(() => r.a().kirimPertama());
      const kiriman = tulisan(s, 'submit');
      const terakhir = kiriman[kiriman.length - 1];
      assert.equal(terakhir.jadwal_pelajaran_id, 'j1');
      assert.equal('jadwal_ids' in terakhir, false);
      assert.deepEqual(Object.keys(s.baris.j2), []);
      assert.ok(Object.keys(s.baris.j1).length > 0, 'jam sah tertulis');
    });

    it(`${nama} lalu tidak ada jam sah tersisa: hanya baca, draf dibuang, tanpa tulisan`, async () => {
      const s = serverTiruan();
      s.tolak['absensi-mapel/submit'] = galatTulis;
      const r = await layar(s, polos());
      r.semuaHadir();
      await r.jalankan(() => r.a().kirimPertama());
      const sebelum = tulisan(s, 'submit').length;
      r.ganti({ blok: seluruh() });
      await r.tunggu();
      assert.ok(r.a().bacaSaja);
      assert.equal(r.a().kotor, false);
      await r.jalankan(() => r.a().kirimPertama());
      assert.equal(tulisan(s, 'submit').length, sebelum, 'tidak ada kiriman baru');
    });
  }

  it('SESI_DIGANTIKAN dan jadwal belum berubah: layar tetap terkunci dengan pesan server', async () => {
    const s = serverTiruan();
    s.tolak['absensi-mapel/submit'] = DIGANTIKAN;
    const r = await layar(s, polos());
    r.semuaHadir();
    await r.jalankan(() => r.a().kirimPertama());
    r.ganti({ blok: polos() });
    await r.tunggu();
    assert.ok(r.a().bacaSaja);
    assert.match(r.a().bacaSaja, /sudah digantikan oleh guru lain/);
  });

  it('SESI_DIGANTIKAN pada layar yang sudah sebagian, lalu J1 ikut digantikan: hanya baca', async () => {
    const s = serverSebagian(['j1']);
    s.tolak['absensi-mapel/submit'] = DIGANTIKAN;
    const r = await layar(s, blokNyata());
    r.semuaHadir();
    await r.jalankan(() => r.a().kirimPertama());
    assert.ok(r.a().bacaSaja);
    r.ganti({ blok: seluruh() });
    await r.tunggu();
    assert.ok(r.a().bacaSaja);
    assert.equal(r.a().kotor, false);
  });

  it('jurnal: BLOK_BERUBAH lalu jadwal sebagian: ketikan dibuang, pesan netral, kirim ulang tanpa jadwal_ids', async () => {
    const s = serverTiruan({ isi: { j1: { a: 1, b: 1 }, j2: { a: 1, b: 1 } } });
    let tolak = true;
    s.tolak['jurnal-harian/submit'] = (b) => (tolak && b.jadwal_ids ? BERUBAH() : null);
    const terisi = () => blokNyata({
      penggantian: undefined, absensi_sudah_diisi: true,
      jam: [jam(1, { absensi_sudah_diisi: true }), jam(2, { absensi_sudah_diisi: true })],
    });
    const r = await layar(s, terisi());
    r.j().ubah({ materi: 'Ketikan lama' });
    r.gambar();
    await r.jalankan(() => r.j().simpan());
    assert.equal(r.j().hasil.blokBerubah, true);
    tolak = false;
    s.blokIds = ['j1'];
    r.ganti({
      blok: blokNyata({ absensi_sudah_diisi: true, jam: [jam(1, { absensi_sudah_diisi: true }), jamGanti(2, { absensi_sudah_diisi: true })] }),
    });
    await r.tunggu();
    assert.equal(r.j().bacaSaja, '');
    assert.equal(r.j().isi.materi, '', 'ketikan lama dibuang');
    assert.equal(r.j().kotor, false);
    assert.equal(r.j().hasil.pesan, PESAN_BLOK_SEBAGIAN.jurnal);
    r.j().ubah({ materi: 'Ketikan baru' });
    r.gambar();
    await r.jalankan(() => r.j().simpan());
    const kiriman = tulisan(s, 'kirimJurnal');
    const terakhir = kiriman[kiriman.length - 1];
    assert.equal(terakhir.jadwal_pelajaran_id, 'j1');
    assert.equal('jadwal_ids' in terakhir, false);
    assert.equal(terakhir.materi, 'Ketikan baru');
  });
});

/** Panel sungguhan digambar dengan keadaan dari layar. */
const panel = (komponen, props) => {
  globalThis.__uji = { state: { user: { userId: 7 } } };
  let pohon;
  const hasil = renderDangkal(() => { pohon = komponen(props); return null; });
  hasil.bongkar();
  const semua = () => cariSemua(pohon, (e) => e.type === 'button');
  return {
    tombol: (teks) => semua().filter((e) => teksPohon(e) === teks),
    teks: () => cariSemua(pohon, (e) => e.type === 'div' || e.type === 'p' || e.type === 'span').map(teksPohon).join(' '),
  };
};

describe('layar: mode Lengkapi pada blok tiga jam sebagian', () => {
  // J1 sudah terisi, J2 digantikan, J3 sah dan masih kosong.
  const tiga = () => blokNyata({
    jadwal_ids: ['j1', 'j2', 'j3'], jumlah_jam: 3, absensi_sudah_diisi: true,
    jam: [jam(1, { absensi_sudah_diisi: true }), jamGanti(2), jam(3)], penggantian: { ...GANTI, jadwal_ids: ['j2'] },
  });

  it('roster memanggil J3 saja, kiriman J3 tanpa jadwal_ids, J1 dan J2 tidak ditulis ulang', async () => {
    const s = serverSebagian(['j3'], { isi: { j1: { a: 1, b: 1 } } });
    const r = await layar(s, tiga());
    assert.equal(r.a().mode, 'masuk', 'mode Lengkapi: formulir isian baru');
    assert.deepEqual([...new Set(s.rosterDibaca)], ['j3'], 'jam terisi dan jam digantikan tidak dimuat sebagai roster');
    assert.deepEqual(r.a().sasaran, ['j3']);
    r.semuaHadir();
    await r.jalankan(() => r.a().kirimPertama());
    const kirim = tulisan(s, 'submit');
    assert.equal(kirim.length, 1);
    assert.equal(kirim[0].jadwal_pelajaran_id, 'j3');
    assert.equal(kirim[0].apply_block, false);
    assert.equal('jadwal_ids' in kirim[0], false);
    assert.deepEqual(Object.keys(s.baris.j2), [], 'jam digantikan tidak ditulis');
    assert.ok(Object.keys(s.baris.j3).length > 0, 'jam sah tertulis');
  });
});

describe('layar: jam sah di tengah blok tiga jam (J1 dan J3 digantikan, J2 sah)', () => {
  const tengah = () => blokNyata({
    jadwal_ids: ['j1', 'j2', 'j3'], jumlah_jam: 3, jam: [jamGanti(1), jam(2), jamGanti(3)],
    penggantian: { ...GANTI, jadwal_ids: ['j1', 'j3'] },
  });

  it('sasaran roster, kiriman, dan jurnal adalah J2; J1 dan J3 tidak dibaca dan tidak ditulis', async () => {
    const s = serverSebagian(['j2']);
    const r = await layar(s, tengah());
    assert.deepEqual([...new Set(s.rosterDibaca)], ['j2']);
    assert.match(r.catatan()[0], /^Digantikan Bayu Nugraha, S\.Pd\. pada jam ke 1, 3\. .* untuk jam ke 2\.$/);
    r.semuaHadir();
    await r.jalankan(() => r.a().kirimPertama());
    const [badan] = tulisan(s, 'submit');
    assert.equal(badan.jadwal_pelajaran_id, 'j2');
    assert.equal('jadwal_ids' in badan, false);
    assert.deepEqual([Object.keys(s.baris.j1), Object.keys(s.baris.j3)], [[], []]);
    r.j().ubah({ materi: 'Materi tengah' });
    r.gambar();
    await r.jalankan(() => r.j().simpan());
    const [jurnal] = tulisan(s, 'kirimJurnal');
    assert.equal(jurnal.jadwal_pelajaran_id, 'j2');
    assert.equal('jadwal_ids' in jurnal, false);
  });
});

describe('layar: PanelAbsensi pada blok sebagian', () => {
  it('mode isi: tanpa baris atau tombol untuk jam digantikan, satu tombol simpan', async () => {
    const s = serverSebagian(['j1']);
    const r = await layar(s, blokNyata());
    const p = panel(m.absensi.default, { a: r.a() });
    assert.equal(p.tombol('Simpan absensi').length, 1);
    assert.equal(p.tombol('Lengkapi jam ke 2').length, 0);
    assert.doesNotMatch(p.teks(), /jam ke 2/);
  });

  it('mode ubah: baris hanya jam sah, jam digantikan tidak ditawarkan untuk dilengkapi', async () => {
    const s = serverSebagian(['j1'], { isi: { j1: { a: 1, b: 1 } } });
    const b = blokNyata({ absensi_sudah_diisi: true, jam: [jam(1, { absensi_sudah_diisi: true }), jamGanti(2)] });
    const r = await layar(s, b);
    await r.buka('Absensi murid');
    const p = panel(m.absensi.default, { a: r.a() });
    assert.equal(r.a().mode, 'ubah');
    assert.equal(p.tombol('Lengkapi jam ke 2').length, 0);
    assert.doesNotMatch(p.teks(), /jam ke 2/);
    assert.ok(p.tombol('Simpan perubahan').length <= 1);
  });
});

// Ulasan B2 (Sedang 1): 409 yang tiba SESUDAH jadwal berubah ke blok sebagian tidak boleh mengunci layar.
describe('layar: urutan terbalik, jadwal berubah ke blok sebagian selagi permintaan tulis berjalan', () => {
  const BERUBAH = () => galat(409, {
    kode: 'BLOK_BERUBAH', jadwal_ids: ['j1'], message: 'Susunan jam blok ini berubah sejak jadwal dimuat. Tidak ada yang disimpan; muat ulang jadwal.',
  });
  const DIGANTIKAN = () => galat(409, { kode: 'SESI_DIGANTIKAN', message: 'Sesi ini sudah digantikan oleh guru lain' });
  const polos = () => blokNyata({ penggantian: undefined, jam: [jam(1), jam(2)] });
  const tunggu = () => new Promise((x) => setTimeout(x, 0));

  for (const [nama, galatTulis] of [['BLOK_BERUBAH', BERUBAH], ['SESI_DIGANTIKAN', DIGANTIKAN]]) {
    it(`absensi ${nama}: formulir J1 terbuka, draf dibuang, pesan netral, kirim ulang tanpa jadwal_ids`, async () => {
      const s = serverTiruan();
      let lepas;
      let tolak = true;
      s.saat['absensi-mapel/submit'] = (b) => (b.jadwal_ids ? new Promise((selesai) => { lepas = selesai; }) : null);
      s.tolak['absensi-mapel/submit'] = (b) => (tolak && b.jadwal_ids ? galatTulis() : null);
      const r = await layar(s, polos());
      r.semuaHadir();
      const kirim = r.a().kirimPertama();
      await tunggu();
      assert.equal(typeof lepas, 'function', 'POST tertahan');
      // Jadwal dimuat ulang oleh jalur lain: J2 kini digantikan, sebelum penolakan tiba.
      s.blokIds = ['j1'];
      r.ganti({ blok: blokNyata() });
      r.gambar();
      await r.tunggu();
      lepas();
      await kirim;
      await r.tunggu();
      assert.equal(r.a().bacaSaja, '', 'tidak terkunci permanen');
      assert.equal(r.a().digantikan, false);
      assert.equal(r.a().kotor, false, 'draf dibuang');
      assert.equal(r.a().hasil.pesan, PESAN_BLOK_SEBAGIAN.absensi);
      assert.deepEqual(r.a().jamIds, ['j1']);
      tolak = false;
      r.semuaHadir();
      await r.jalankan(() => r.a().kirimPertama());
      const kiriman = tulisan(s, 'submit');
      const terakhir = kiriman[kiriman.length - 1];
      assert.equal(terakhir.jadwal_pelajaran_id, 'j1');
      assert.equal('jadwal_ids' in terakhir, false);
      assert.deepEqual(Object.keys(s.baris.j2), []);
      assert.ok(Object.keys(s.baris.j1).length > 0);
    });

    it(`jurnal ${nama}: formulir J1 terbuka, ketikan dibuang, pesan netral, kirim ulang tanpa jadwal_ids`, async () => {
      const s = serverTiruan({ isi: { j1: { a: 1, b: 1 }, j2: { a: 1, b: 1 } } });
      let lepas;
      let tolak = true;
      s.saat['jurnal-harian/submit'] = (b) => (b.jadwal_ids ? new Promise((selesai) => { lepas = selesai; }) : null);
      s.tolak['jurnal-harian/submit'] = (b) => (tolak && b.jadwal_ids ? galatTulis() : null);
      const terisi = blokNyata({
        penggantian: undefined, absensi_sudah_diisi: true,
        jam: [jam(1, { absensi_sudah_diisi: true }), jam(2, { absensi_sudah_diisi: true })],
      });
      const r = await layar(s, terisi);
      r.j().ubah({ materi: 'Ketikan lama' });
      r.gambar();
      const kirim = r.j().simpan();
      await tunggu();
      assert.equal(typeof lepas, 'function', 'POST tertahan');
      s.blokIds = ['j1'];
      r.ganti({ blok: blokNyata({ absensi_sudah_diisi: true, jam: [jam(1, { absensi_sudah_diisi: true }), jamGanti(2, { absensi_sudah_diisi: true })] }) });
      r.gambar();
      await r.tunggu();
      lepas();
      await kirim;
      await r.tunggu();
      assert.equal(r.j().bacaSaja, '', 'tidak terkunci permanen');
      assert.equal(r.j().isi.materi, '', 'ketikan lama dibuang');
      assert.equal(r.j().kotor, false);
      assert.equal(r.j().hasil.pesan, PESAN_BLOK_SEBAGIAN.jurnal);
      tolak = false;
      r.j().ubah({ materi: 'Ketikan baru' });
      r.gambar();
      await r.jalankan(() => r.j().simpan());
      const kiriman = tulisan(s, 'kirimJurnal');
      const terakhir = kiriman[kiriman.length - 1];
      assert.equal(terakhir.jadwal_pelajaran_id, 'j1');
      assert.equal('jadwal_ids' in terakhir, false);
      assert.equal(terakhir.materi, 'Ketikan baru');
    });
  }

  it('SESI_DIGANTIKAN urutan terbalik lalu tidak ada jam sah tersisa: tetap hanya baca', async () => {
    const s = serverTiruan();
    let lepas;
    s.saat['absensi-mapel/submit'] = () => new Promise((selesai) => { lepas = selesai; });
    s.tolak['absensi-mapel/submit'] = DIGANTIKAN;
    const r = await layar(s, polos());
    r.semuaHadir();
    const kirim = r.a().kirimPertama();
    await tunggu();
    r.ganti({ blok: blokNyata({ jam: [jamGanti(1), jamGanti(2)], penggantian: { ...GANTI, jadwal_ids: ['j1', 'j2'] } }) });
    r.gambar();
    await r.tunggu();
    lepas();
    await kirim;
    await r.tunggu();
    assert.ok(r.a().bacaSaja);
    assert.equal(r.a().kotor, false);
    assert.equal(tulisan(s, 'submit').length, 0, 'tidak ada yang ditulis');
  });
});

describe('layar: 409 SESI_DIGANTIKAN pada jurnal menuju blok sebagian (urutan normal)', () => {
  const DIGANTIKAN = () => galat(409, { kode: 'SESI_DIGANTIKAN', message: 'Sesi ini sudah digantikan oleh guru lain' });

  it('jadwal sesudahnya menunjukkan J1 sah: formulir terbuka, ketikan dibuang, kirim ulang tanpa jadwal_ids', async () => {
    const s = serverTiruan({ isi: { j1: { a: 1, b: 1 }, j2: { a: 1, b: 1 } } });
    let tolak = true;
    s.tolak['jurnal-harian/submit'] = (b) => (tolak && b.jadwal_ids ? DIGANTIKAN() : null);
    const terisi = blokNyata({
      penggantian: undefined, absensi_sudah_diisi: true,
      jam: [jam(1, { absensi_sudah_diisi: true }), jam(2, { absensi_sudah_diisi: true })],
    });
    const r = await layar(s, terisi);
    r.j().ubah({ materi: 'Ketikan lama' });
    r.gambar();
    await r.jalankan(() => r.j().simpan());
    assert.ok(r.j().bacaSaja, 'terkunci sampai jadwal berubah');
    tolak = false;
    s.blokIds = ['j1'];
    r.ganti({ blok: blokNyata({ absensi_sudah_diisi: true, jam: [jam(1, { absensi_sudah_diisi: true }), jamGanti(2, { absensi_sudah_diisi: true })] }) });
    await r.tunggu();
    assert.equal(r.j().bacaSaja, '');
    assert.equal(r.j().isi.materi, '');
    assert.equal(r.j().hasil.pesan, PESAN_BLOK_SEBAGIAN.jurnal);
    r.j().ubah({ materi: 'Ketikan baru' });
    r.gambar();
    await r.jalankan(() => r.j().simpan());
    const kiriman = tulisan(s, 'kirimJurnal');
    const terakhir = kiriman[kiriman.length - 1];
    assert.equal(terakhir.jadwal_pelajaran_id, 'j1');
    assert.equal('jadwal_ids' in terakhir, false);
  });
});

// Temuan peramban B2 ulang #1 dan #2: 409 pada kirim per jam (mode Lengkapi) sesudah sebagian jam diterima server.
describe('layar: 409 sesudah sebagian jam diterima server (Lengkapi multi-jam)', () => {
  const BERUBAH = () => galat(409, {
    kode: 'BLOK_BERUBAH', jadwal_ids: ['j1', 'j2'], message: 'Susunan jam blok ini berubah sejak jadwal dimuat. Tidak ada yang disimpan; muat ulang jadwal.',
  });
  const DIGANTIKAN = () => galat(409, { kode: 'SESI_DIGANTIKAN', message: 'Sesi ini sudah digantikan oleh guru lain' });
  // J1 terisi; J2 dan J3 kosong dan dapat diisi: dikirim per jam (J2 lalu J3).
  const lengkapi = () => blokNyata({
    jadwal_ids: ['j1', 'j2', 'j3'], jumlah_jam: 3, penggantian: undefined, absensi_sudah_diisi: true,
    jam: [jam(1, { absensi_sudah_diisi: true }), jam(2), jam(3)],
  });
  const terisiSemua = (n) => Array.from({ length: n }, (_, i) => jam(i + 1, { absensi_sudah_diisi: true }));
  const NETRAL_TERSIMPAN = /Jam yang sudah diterima server tersimpan\./;

  for (const [nama, galatTulis] of [['SESI_DIGANTIKAN', DIGANTIKAN], ['BLOK_BERUBAH', BERUBAH]]) {
    it(`${nama} pada J3 sesudah J2 tersimpan: pesan tanpa "Tidak ada yang disimpan", tiga pesan konsisten`, async () => {
      const s = serverTiruan({ isi: { j1: { a: 1, b: 1 } } });
      s.tolak['absensi-mapel/submit'] = (b) => (b.jadwal_pelajaran_id === 'j3' ? galatTulis() : null);
      const r = await layar(s, lengkapi());
      assert.equal(r.a().mode, 'masuk');
      assert.deepEqual(r.a().sasaran, ['j2', 'j3'], 'dikirim per jam, J2 lalu J3');
      r.semuaHadir();
      await r.jalankan(() => r.a().kirimPertama());
      // Penolakan J3 terjadi di server tiruan sebelum dicatat sebagai tulisan; hanya J2 yang diterima.
      assert.deepEqual(tulisan(s, 'submit').map((x) => x.jadwal_pelajaran_id), ['j2']);
      assert.equal(tulisan(s, 'submit')[0].apply_block, false);
      assert.ok(Object.keys(s.baris.j2).length > 0, 'J2 diterima server');
      // Jadwal dimuat ulang: J3 digantikan, J1 dan J2 terisi.
      s.blokIds = ['j1', 'j2'];
      r.ganti({
        blok: blokNyata({
          jadwal_ids: ['j1', 'j2', 'j3'], jumlah_jam: 3, absensi_sudah_diisi: true,
          jam: [...terisiSemua(2), jamGanti(3)], penggantian: { ...GANTI, jadwal_ids: ['j3'] },
        }),
      });
      await r.tunggu();
      const pesan = r.a().hasil.pesan;
      assert.doesNotMatch(pesan, /Tidak ada yang disimpan/);
      assert.match(pesan, NETRAL_TERSIMPAN);
      assert.doesNotMatch(pesan, /formulir kini hanya untuk jam yang masih dapat diisi|simpan lagi|\bAnda\b|—/);
      assert.equal(pesan, pesanBlokSebagian('absensi', { tersimpan: true, formulir: false }));
      // Banner atas dan kotak kartu sepakat dengan alert: absensi semua jam sah sudah terisi, hanya jurnal yang tersisa.
      assert.match(r.catatan()[0], /Jam yang digantikan hanya dapat dilihat\. Jurnal diisi untuk jam ke 1, 2\.$/);
      assert.doesNotMatch(r.catatan()[0], /Absensi dan jurnal diisi/);
      assert.match(r.a().tertutupKarena, /Tidak ada jam pada blok ini yang dapat diisi dari web/);
      assert.match(pesan, /sudah terisi; jam yang digantikan hanya dapat dilihat/);
      assert.equal(r.a().kotor, false);
    });
  }

  it('J2 sebagai jam pertama ditolak (tidak ada yang tersimpan), J3 sah kosong: pesan lama tetap, formulir J3', async () => {
    const s = serverTiruan({ isi: { j1: { a: 1, b: 1 } } });
    s.tolak['absensi-mapel/submit'] = (b) => (b.jadwal_pelajaran_id === 'j2' ? DIGANTIKAN() : null);
    const r = await layar(s, lengkapi());
    r.semuaHadir();
    await r.jalankan(() => r.a().kirimPertama());
    assert.deepEqual(tulisan(s, 'submit'), [], 'J2 ditolak sebelum diterima, J3 tidak dikirim');
    s.blokIds = ['j1', 'j3'];
    r.ganti({
      blok: blokNyata({
        jadwal_ids: ['j1', 'j2', 'j3'], jumlah_jam: 3, absensi_sudah_diisi: true,
        jam: [jam(1, { absensi_sudah_diisi: true }), jamGanti(2), jam(3)], penggantian: { ...GANTI, jadwal_ids: ['j2'] },
      }),
    });
    await r.tunggu();
    assert.equal(r.a().hasil.pesan, PESAN_BLOK_SEBAGIAN.absensi);
    assert.match(r.a().hasil.pesan, /Tidak ada yang disimpan\./);
    assert.equal(r.a().tertutupKarena, '');
    assert.match(r.catatan()[0], /Absensi diisi untuk jam ke 3; jurnal diisi untuk jam ke 1, 3\.$/);
  });

  it('seluruh jam sah terisi pada blok sebagian tanpa 409: banner tidak menjanjikan pengisian', async () => {
    const s = serverSebagian(['j1'], { isi: { j1: { a: 1, b: 1 } } });
    const b = blokNyata({
      absensi_sudah_diisi: true, jurnal_sudah_diisi: true, jurnal_id: 'u1',
      jam: [jam(1, { absensi_sudah_diisi: true, jurnal_id: 'u1' }), jamGanti(2)],
    });
    const r = await layar(s, b);
    assert.match(r.catatan()[0], /Jam yang digantikan hanya dapat dilihat\. Semua jam yang dapat diisi sudah terisi\.$/);
    assert.doesNotMatch(r.catatan()[0], /diisi untuk jam ke/);
  });

  it('jurnal: tanpa sasaran jurnal tersisa, pesan tidak menjanjikan formulir', () => {
    assert.match(pesanBlokSebagian('jurnal', { formulir: false }), /Jurnal semua jam yang dapat diisi sudah terisi; jam yang digantikan hanya dapat dilihat\.$/);
    assert.match(pesanBlokSebagian('jurnal', { formulir: true }), /Tidak ada yang disimpan\. Isian yang belum tersimpan dibuang; formulir kini/);
  });

  it('pesan terkunci penuh: sebut jam yang diterima server bila ada, selain itu pesan lama', () => {
    assert.equal(pesanBlokDigantikan('absensi'), PESAN_BLOK_DIGANTIKAN.absensi);
    assert.match(PESAN_BLOK_DIGANTIKAN.jurnal, /Tidak ada yang disimpan\./);
    for (const bagian of ['absensi', 'jurnal']) {
      const pesan = pesanBlokDigantikan(bagian, true);
      assert.doesNotMatch(pesan, /Tidak ada yang disimpan/);
      assert.match(pesan, /Jam yang sudah diterima server tersimpan\. .*hanya dapat dilihat\.$/);
    }
  });
});

// Ulasan B2b (Sedang 1 dan 2, Ringan 4 dan 6): 409 BLOK_BERUBAH dari layar yang SUDAH blok sebagian, dan pesan kirim per jam.
describe('layar: 409 BLOK_BERUBAH dari layar yang sudah blok sebagian', () => {
  const BERUBAH = (ids = ['j1']) => galat(409, {
    kode: 'BLOK_BERUBAH', jadwal_ids: ids, message: 'Susunan jam blok ini berubah sejak jadwal dimuat. Tidak ada yang disimpan; muat ulang jadwal.',
  });
  const seluruh = (lain = {}) => blokNyata({ jam: [jamGanti(1), jamGanti(2)], penggantian: { ...GANTI, jadwal_ids: ['j1', 'j2'] }, ...lain });
  const terisi = (n) => jam(n, { absensi_sudah_diisi: true });

  it('subkasus A (absensi): jadwal baru seluruhnya digantikan; pesan terkunci muncul dan tidak ada janji formulir', async () => {
    const s = serverSebagian(['j1']);
    s.tolak['absensi-mapel/submit'] = () => BERUBAH();
    const r = await layar(s, blokNyata());
    r.semuaHadir();
    await r.jalankan(() => r.a().kirimPertama());
    // Sebelum jadwal baru tiba: pesan server apa adanya, bendera blok berubah masih ada, draf belum dibuang oleh efek.
    assert.equal(r.a().hasil.blokBerubah, true);
    assert.doesNotMatch(r.a().hasil.pesan, /formulir kini hanya untuk jam/);
    assert.equal(r.a().kotor, true);
    r.ganti({ blok: seluruh() });
    await r.tunggu();
    assert.ok(r.a().bacaSaja);
    assert.equal(r.a().hasil.pesan, PESAN_BLOK_DIGANTIKAN.absensi);
    assert.doesNotMatch(r.a().hasil.pesan, /formulir kini hanya untuk jam/);
    assert.equal(r.a().kotor, false);
  });

  it('subkasus B (Lengkapi 4 jam): J2 diterima, J3 BLOK_BERUBAH; jadwal baru tanpa jam sah kosong: alert tidak menjanjikan formulir', async () => {
    const s = serverSebagian(['j1', 'j2', 'j3'], { isi: { j1: { a: 1, b: 1 } } });
    s.baris.j4 = {};
    s.tolak['absensi-mapel/submit'] = (b) => (b.jadwal_pelajaran_id === 'j3' ? BERUBAH(['j1', 'j2']) : null);
    const empat = (jamSusun, ganti) => blokNyata({
      jadwal_ids: ['j1', 'j2', 'j3', 'j4'], jumlah_jam: 4, absensi_sudah_diisi: true, jam: jamSusun, penggantian: { ...GANTI, jadwal_ids: ganti },
    });
    const r = await layar(s, empat([terisi(1), jam(2), jam(3), jamGanti(4)], ['j4']));
    assert.deepEqual(r.a().sasaran, ['j2', 'j3']);
    r.semuaHadir();
    await r.jalankan(() => r.a().kirimPertama());
    // Sedang 2: awalan menyebut jam yang tersimpan, jadi pesan tidak boleh menyatakan tidak ada yang disimpan.
    assert.equal(r.a().hasil.pesan, `Jam ke 2 sudah tersimpan. Jam ke 3: ${PESAN_BLOK_BERUBAH_TERSIMPAN}`);
    assert.doesNotMatch(r.a().hasil.pesan, /Tidak ada yang disimpan/);
    s.blokIds = ['j1', 'j2'];
    r.ganti({ blok: empat([terisi(1), terisi(2), jamGanti(3), jamGanti(4)], ['j3', 'j4']) });
    await r.tunggu();
    assert.equal(r.a().hasil.pesan, pesanBlokSebagian('absensi', { tersimpan: true, formulir: false }));
    assert.doesNotMatch(r.a().hasil.pesan, /formulir kini hanya untuk jam yang masih dapat diisi|Tidak ada yang disimpan/);
    assert.match(r.a().tertutupKarena, /Tidak ada jam pada blok ini yang dapat diisi dari web/);
  });

  it('subkasus C (jurnal): ketikan tidak terhapus sebelum jadwal baru tiba, tetap tampil terkunci sesudah seluruh blok digantikan', async () => {
    const s = serverSebagian(['j1'], { isi: { j1: { a: 1, b: 1 } } });
    s.tolak['jurnal-harian/submit'] = () => BERUBAH();
    const b = blokNyata({ absensi_sudah_diisi: true, jam: [terisi(1), jamGanti(2)] });
    const r = await layar(s, b);
    r.j().ubah({ materi: 'Ketikan penting guru' });
    r.gambar();
    await r.jalankan(() => r.j().simpan());
    assert.equal(r.j().hasil.blokBerubah, true);
    assert.equal(r.j().isi.materi, 'Ketikan penting guru', 'ketikan belum dibuang');
    assert.equal(r.j().kotor, true);
    assert.doesNotMatch(r.j().hasil.pesan, /formulir kini hanya untuk jam/);
    r.ganti({ blok: seluruh({ absensi_sudah_diisi: true, jam: [jamGanti(1, { absensi_sudah_diisi: true }), jamGanti(2, { absensi_sudah_diisi: true })] }) });
    await r.tunggu();
    assert.ok(r.j().bacaSaja);
    assert.equal(r.j().isi.materi, 'Ketikan penting guru', 'ketikan tetap tampil agar dapat disalin');
    assert.equal(r.j().hasil.pesan, PESAN_BLOK_DIGANTIKAN.jurnal);
    assert.deepEqual(tulisan(s, 'kirimJurnal'), []);
  });

  it('jadwal baru tetap blok sebagian yang berbeda: efek berjalan sesudah jadwal berubah (formulir jam sah, draf dibuang)', async () => {
    const s = serverSebagian(['j1']);
    s.tolak['absensi-mapel/submit'] = () => BERUBAH();
    const r = await layar(s, blokNyata());
    r.semuaHadir();
    await r.jalankan(() => r.a().kirimPertama());
    assert.equal(r.a().kotor, true);
    // J3 baru digantikan juga; J1 tetap sah dan kosong.
    s.blokIds = ['j1', 'j2'];
    r.ganti({
      blok: blokNyata({
        jadwal_ids: ['j1', 'j2', 'j3'], jumlah_jam: 3, jam: [jam(1), jam(2), jamGanti(3)], penggantian: { ...GANTI, jadwal_ids: ['j3'] },
      }),
    });
    await r.tunggu();
    assert.equal(r.a().kotor, false);
    assert.equal(r.a().hasil.pesan, PESAN_BLOK_SEBAGIAN.absensi);
  });
});

describe('layar: pesan kirim per jam (Lengkapi) pada blok biasa', () => {
  const BERUBAH = () => galat(409, { kode: 'BLOK_BERUBAH', jadwal_ids: ['j1', 'j2'], message: 'Susunan jam blok ini berubah sejak jadwal dimuat.' });
  const lengkapi = () => blokNyata({
    jadwal_ids: ['j1', 'j2', 'j3'], jumlah_jam: 3, penggantian: undefined, absensi_sudah_diisi: true,
    jam: [jam(1, { absensi_sudah_diisi: true }), jam(2), jam(3)],
  });

  it('jam pertama diterima lalu BLOK_BERUBAH: tanpa "Tidak ada yang disimpan"', async () => {
    const s = serverTiruan({ isi: { j1: { a: 1, b: 1 } } });
    s.tolak['absensi-mapel/submit'] = (b) => (b.jadwal_pelajaran_id === 'j3' ? BERUBAH() : null);
    const r = await layar(s, lengkapi());
    r.semuaHadir();
    await r.jalankan(() => r.a().kirimPertama());
    assert.equal(r.a().hasil.pesan, `Jam ke 2 sudah tersimpan. Jam ke 3: ${PESAN_BLOK_BERUBAH_TERSIMPAN}`);
    assert.doesNotMatch(r.a().hasil.pesan, /Tidak ada yang disimpan/);
  });

  it('tidak ada jam diterima (jam pertama ditolak): pesan lama tetap', async () => {
    const s = serverTiruan({ isi: { j1: { a: 1, b: 1 } } });
    s.tolak['absensi-mapel/submit'] = () => BERUBAH();
    const r = await layar(s, lengkapi());
    r.semuaHadir();
    await r.jalankan(() => r.a().kirimPertama());
    assert.match(r.a().hasil.pesan, /Tidak ada yang disimpan; periksa jamnya lalu simpan lagi\./);
    assert.doesNotMatch(r.a().hasil.pesan, /sudah tersimpan\./);
  });

  it('putaran beruntun: putaran pertama menerima jam lalu 409, putaran kedua ditolak tanpa jam diterima: pesan tidak bocor', async () => {
    const s = serverTiruan({ isi: { j1: { a: 1, b: 1 } } });
    s.tolak['absensi-mapel/submit'] = (b) => (b.jadwal_pelajaran_id === 'j3' ? BERUBAH() : null);
    const r = await layar(s, lengkapi());
    r.semuaHadir();
    await r.jalankan(() => r.a().kirimPertama());
    assert.match(r.a().hasil.pesan, /^Jam ke 2 sudah tersimpan\./);
    // Jam 3 masih kosong dan dikirim lagi; kali ini ditolak sejak jam pertama putaran itu.
    r.semuaHadir();
    await r.jalankan(() => r.a().kirimPertama());
    assert.doesNotMatch(r.a().hasil.pesan, /sudah tersimpan\./);
    assert.match(r.a().hasil.pesan, /Tidak ada yang disimpan; periksa jamnya lalu simpan lagi\./);
  });

  it('BLOK_BERUBAH mode Lengkapi berujung seluruh blok digantikan dengan jam tersimpan: pesan terkunci menyebut jam diterima', async () => {
    const s = serverTiruan({ isi: { j1: { a: 1, b: 1 } } });
    s.tolak['absensi-mapel/submit'] = (b) => (b.jadwal_pelajaran_id === 'j3' ? BERUBAH() : null);
    const r = await layar(s, lengkapi());
    r.semuaHadir();
    await r.jalankan(() => r.a().kirimPertama());
    r.ganti({
      blok: blokNyata({
        jadwal_ids: ['j1', 'j2', 'j3'], jumlah_jam: 3, jam: [jamGanti(1), jamGanti(2), jamGanti(3)],
        penggantian: { ...GANTI, jadwal_ids: ['j1', 'j2', 'j3'] },
      }),
    });
    await r.tunggu();
    assert.ok(r.a().bacaSaja);
    assert.equal(r.a().hasil.pesan, pesanBlokDigantikan('absensi', true));
    assert.doesNotMatch(r.a().hasil.pesan, /Tidak ada yang disimpan/);
  });
});

describe('layar: tab awal pada blok sebagian', () => {
  const tutupJurnal = { bisa_diisi: false, bisa_diisi_absensi: true, bisa_diisi_jurnal: false };

  it('absensi terisi, jurnal jam sah tidak dapat diisi: mendarat di Absensi, bukan Jurnal kosong', async () => {
    const s = serverSebagian(['j1'], { isi: { j1: { a: 1, b: 1 } } });
    const b = blokNyata({ keadaan: 'tertutup', absensi_sudah_diisi: true, jam: [jam(1, { absensi_sudah_diisi: true, ...tutupJurnal }), jamGanti(2)] });
    const r = await layar(s, b);
    assert.ok(r.a(), 'tab Absensi tampil');
    assert.ok(!cariNama(r.nilai(), 'PanelJurnal'));
  });

  it('absensi terisi, jurnal jam sah masih dapat diisi: mendarat di Jurnal', async () => {
    const s = serverSebagian(['j1'], { isi: { j1: { a: 1, b: 1 } } });
    const b = blokNyata({ absensi_sudah_diisi: true, jam: [jam(1, { absensi_sudah_diisi: true }), jamGanti(2)] });
    const r = await layar(s, b);
    assert.ok(cariNama(r.nilai(), 'PanelJurnal'));
    assert.ok(!r.a());
  });
});
