// Temuan tinjauan atas ca77a338 (tolok ukur ponsel) dan uji tulis sungguhan, diuji lewat layar sesi, panel, dan kartu
// dengan server tiruan.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { blok, galat, jurnalTersimpan, pasang, serverTiruan } from './ujiServer.js';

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
      galat: 'src/apps/guru-sekolah/isi-absensi/galatIsi.js',
      kartu: 'src/apps/guru-sekolah/dasbor/jadwalDasbor.js',
    },
    { tiruan: { 'utils/axiosInstance$': 'module.exports = new Proxy({}, { get: (_, k) => (...a) => globalThis.__klien[k](...a) });' } },
  );
});

const gambarPanel = (komponen, props) => {
  let pohon;
  renderDangkal(() => { pohon = komponen(props); return pohon; }).bongkar();
  return pohon;
};

const layar = async (s, b = blok()) => {
  globalThis.__klien = s.klien;
  const r = pasang(m.halaman.LayarSesi, { blok: b, tanggal: '2026-12-16', userId: 7, onMuatJadwal: () => {} });
  await r.tunggu();
  const a = () => cariNama(r.nilai(), 'PanelAbsensi')?.props.a;
  const j = () => cariNama(r.nilai(), 'PanelJurnal')?.props.j;
  const panel = () => gambarPanel(m.absensi.default, { a: a() });
  const teks = () => teksPohon(panel());
  const tombol = (t) => cariSemua(panel(), (e) => e.type === 'button' && teksPohon(e) === t)[0];
  const tab = async (t) => {
    cariSemua(r.nilai(), (e) => e.type === 'button' && teksPohon(e) === t)[0].props.onClick();
    r.gambar();
    await r.tunggu();
  };
  const jalankan = async (fn) => { await fn(); await r.tunggu(); };
  const tekan = async (t) => { tombol(t).props.onClick(); r.gambar(); await r.tunggu(); };
  const pilih = (id, label) => { a().pilih(a().murid.find((x) => x.id === id), label); r.gambar(); };
  const semuaHadir = () => { a().semuaHadir(false); r.gambar(); };
  const dilepas = () => cariNama(r.nilai(), 'TanpaAkses') !== null;
  return { ...r, a, j, teks, tombol, tab, tekan, jalankan, pilih, semuaHadir, dilepas };
};
const tulisan = (s, jenis) => s.tulis.filter(([x]) => !jenis || x === jenis).map(([, badan]) => badan);
const kirim = (s) => tulisan(s, 'submit').map((x) => [x.jadwal_pelajaran_id, x.apply_block, x.entries.map((e) => e.siswa_id).join()]);
const penuh = { j1: { a: 1, b: 1 }, j2: { a: 1, b: 1 } };
const terisi = (lain = {}) => blok({ absensi_sudah_diisi: true, ...lain });
const berjurnal = (lain = {}) => terisi({ jurnal_sudah_diisi: true, jurnal_id: 'u', ...lain });
const TIDAK_ADA = () => galat(404, { message: 'Jadwal pelajaran tidak ditemukan' });
const konflik = (daftar) => () => galat(409, {
  kode: 'ABSENSI_SUDAH_BERBEDA', message: 'Sebagian absensi sudah terisi dengan data berbeda. Muat ulang daftar.',
  konflik: daftar.map(([jam, id]) => ({ jadwal_pelajaran_id: jam, siswa_id: id })),
});

describe('HARUS 1: jam yang akan berubah selalu disebut sebelum disimpan', () => {
  it('nilai antarjam sama: keterangan cakupan tampil, dan tiap murid yang diubah menyebut jamnya', async () => {
    const s = serverTiruan({ isi: penuh });
    const r = await layar(s, berjurnal());
    assert.match(r.teks(), /Pilihan di sini berlaku untuk jam ke 1, 2\./);
    r.pilih('a', 'S');
    assert.deepEqual(r.a().akanBerubah, [{ id: 'a', ke: [1, 2] }]);
    assert.match(r.teks(), /Akan diubah: jam ke 1, 2\./);
    assert.match(r.teks(), /Yang akan diubah saat disimpan: jam ke 1, 2 \(1 murid\)\./);
  });

  it('hanya jam yang benar-benar ditulis yang disebut', async () => {
    const s = serverTiruan({ isi: { j1: { a: 3, b: 1 }, j2: { a: 1, b: 1 } } });
    const r = await layar(s, berjurnal());
    r.pilih('a', 'S');
    assert.deepEqual(r.a().akanBerubah, [{ id: 'a', ke: [2] }]);
    await r.jalankan(() => r.a().simpanPerubahan());
    assert.deepEqual(tulisan(s, 'update')[0].entries.map((e) => e.absensi_mapel_id), ['j2:a']);
  });

  it('blok satu jam tidak memakai keterangan jam', async () => {
    const s = serverTiruan({ isi: { j1: { a: 1, b: 1 } } });
    const r = await layar(s, berjurnal({ jadwal_ids: ['j1'] }));
    r.pilih('a', 'S');
    assert.doesNotMatch(r.teks(), /Akan diubah|berlaku untuk jam/);
  });
});

describe('HARUS 2: jam kosong dilengkapi walau server tanpa jam[]', () => {
  const siapkan = async (lain = {}) => {
    const s = serverTiruan({ isi: { j1: { a: 3, b: 1 } } });
    const r = await layar(s, berjurnal(lain));
    await r.tab('Absensi murid');
    return { s, r };
  };

  it('dari id-list: tombol Lengkapi, roster jam kosong, satu POST hanya untuk jam itu', async () => {
    const { s, r } = await siapkan();
    await r.tekan('Lengkapi jam ke 2');
    assert.equal(r.a().mode, 'masuk');
    assert.deepEqual(r.a().murid.map((x) => x.statusId), [null, null]);
    assert.match(r.teks(), /Mengisi jam ke 2 saja/);
    r.semuaHadir();
    await r.jalankan(() => r.a().kirimPertama());
    assert.deepEqual(kirim(s), [['j2', false, 'a,b']]);
    assert.deepEqual(r.a().hasil, { jenis: 'berhasil', pesan: 'Absensi tersimpan.' });
    assert.equal(r.a().mode, 'ubah');
    assert.equal(r.a().murid[0].statusId, 3);
  });

  it('409 saat melengkapi: murid lain hanya dikirim ke jam yang dilengkapi', async () => {
    const { s, r } = await siapkan();
    s.murid.push('c');
    await r.tekan('Lengkapi jam ke 2');
    r.semuaHadir();
    s.tolak['absensi-mapel/submit'] = konflik([['j2', 'a']]);
    s.baris.j2.a = { status: 2, catatan: null };
    await r.jalankan(() => r.a().kirimPertama());
    delete s.tolak['absensi-mapel/submit'];
    s.tulis.length = 0;
    await r.jalankan(() => r.a().simpanSisanya());
    assert.deepEqual(kirim(s), [['j2', false, 'b,c']]);
  });

  it('server memecah blok: jam tetap disebut dengan nomor bloknya', async () => {
    const { s, r } = await siapkan();
    s.blokIds = ['j2'];
    await r.tekan('Lengkapi jam ke 2');
    assert.match(r.teks(), /Mengisi jam ke 2 saja/);
    r.semuaHadir();
    await r.jalankan(() => r.a().kirimPertama());
    assert.deepEqual(kirim(s), [['j2', false, 'a,b']]);
  });

  it('sesi tertutup: tidak ditawarkan', async () => {
    const { r } = await siapkan({ keadaan: 'tertutup' });
    assert.equal(r.tombol('Lengkapi jam ke 2'), undefined);
    assert.match(r.teks(), /Jam ke 2 belum berisi absensi/);
  });
});

describe('HARUS 3: jurnal buatan pengganti', () => {
  const siapkan = async () => {
    const s = serverTiruan({ isi: penuh });
    s.jurnalRinci.u = { ...jurnalTersimpan({ materi: 'Lama', tp: [1], kegiatan: ['diskusi'] }), dapat_ubah_pilihan: false };
    s.tolak['jurnal-harian/pilihan'] = TIDAK_ADA;
    const r = await layar(s, berjurnal());
    await r.tab('Jurnal');
    return { s, r };
  };

  it('pilihan 404: materi dan catatan tetap bisa diubah, TP dan kegiatan terkunci dengan keterangan', async () => {
    const { s, r } = await siapkan();
    assert.equal(r.dilepas(), false);
    assert.equal(r.j().siap, true);
    assert.equal(r.j().bolehPilihan, false);
    const teks = teksPohon(gambarPanel(m.jurnal.default, { j: r.j(), edit: true }));
    assert.match(teks, /hanya dapat diubah oleh pembuatnya/);
    assert.match(teks, /TP 1/);
    assert.doesNotMatch(teks, /tidak lagi ada di daftar/);
    r.j().ubah({ materi: 'Baru', catatan: 'c' });
    r.gambar();
    await r.jalankan(() => r.j().simpan());
    assert.deepEqual(tulisan(s, 'ubahJurnal'), [{ id: 'u', materi: 'Baru', catatan: 'c' }]);
    assert.equal(r.j().hasil.jenis, 'berhasil');
  });

  it('pilihan gagal karena server: tetap galat, bukan dikunci diam-diam', async () => {
    const s = serverTiruan({ isi: penuh });
    s.jurnalRinci.u = jurnalTersimpan({ materi: 'Lama' });
    s.tolak['jurnal-harian/pilihan'] = () => galat(500);
    const r = await layar(s, berjurnal());
    await r.tab('Jurnal');
    assert.equal(r.j().siap, false);
  });
});

describe('HARUS 4: jadwal tidak ditemukan sesudah penugasan dicabut melepas data murid', () => {
  const ubah = async () => {
    const s = serverTiruan({ isi: penuh });
    const r = await layar(s, berjurnal());
    r.pilih('a', 'S');
    return { s, r };
  };

  it('baca ulang id-list saat menyimpan', async () => {
    const { s, r } = await ubah();
    s.tolak['absensi-mapel/id-list'] = TIDAK_ADA;
    await r.jalankan(() => r.a().simpanPerubahan());
    assert.equal(r.dilepas(), true);
    assert.equal(r.a(), undefined);
    assert.deepEqual(s.tulis, []);
  });

  it('muat ulang sesudah PUT diterima', async () => {
    const { s, r } = await ubah();
    s.tolak['absensi-mapel/update'] = () => { s.tolak['absensi-mapel/id-list'] = TIDAK_ADA; return null; };
    await r.jalankan(() => r.a().simpanPerubahan());
    assert.equal(r.dilepas(), true);
  });

  it('roster saat dibuka', async () => {
    const s = serverTiruan();
    s.tolak['absensi-mapel/roster'] = TIDAK_ADA;
    const r = await layar(s);
    assert.equal(r.dilepas(), true);
  });

  it('baca daftar sesudah 409 dan pada Simpan murid lain', async () => {
    for (const saat of ['409', 'sisanya']) {
      const s = serverTiruan();
      const r = await layar(s);
      r.semuaHadir();
      s.tolak['absensi-mapel/submit'] = konflik([['j1', 'a']]);
      if (saat === '409') s.tolak['absensi-mapel/id-list'] = TIDAK_ADA;
      await r.jalankan(() => r.a().kirimPertama());
      if (saat === 'sisanya') {
        s.tolak['absensi-mapel/id-list'] = TIDAK_ADA;
        await r.jalankan(() => r.a().simpanSisanya());
      }
      assert.equal(r.dilepas(), true, saat);
    }
  });

  it('rute belum tersedia bukan pencabutan akses', async () => {
    const s = serverTiruan();
    s.tolak['absensi-mapel/roster'] = () => galat(404, { error: 'Endpoint not found' });
    const r = await layar(s);
    assert.equal(r.dilepas(), false);
    assert.notEqual(cariNama(r.nilai(), 'KeteranganPonsel'), null);
  });
});

describe('uji tulis: sesudah Simpan murid lain tidak ada isian tersembunyi yang menimpa', () => {
  const siapkan = async () => {
    const s = serverTiruan({ murid: ['a', 'b'] });
    const r = await layar(s);
    r.semuaHadir();
    s.tolak['absensi-mapel/submit'] = konflik([['j2', 'a']]);
    s.baris.j2.a = { status: 9, catatan: null };
    await r.jalankan(() => r.a().kirimPertama());
    delete s.tolak['absensi-mapel/submit'];
    return { s, r };
  };

  it('layar menampilkan nilai tersimpan, daftar beda tetap ada, dan tidak ada PUT tanpa pilihan baru', async () => {
    const { s, r } = await siapkan();
    s.tulis.length = 0;
    await r.jalankan(() => r.a().simpanSisanya());
    assert.equal(r.a().mode, 'ubah');
    assert.deepEqual(r.a().draf, {});
    assert.equal(r.a().kotor, false);
    assert.deepEqual(r.a().beda.map((b) => [b.nama, b.isian, b.jam]), [['Murid A', 'Hadir', [{ ke: 2, nilai: 'Tanpa Keterangan' }]]]);
    assert.match(r.teks(), /Murid yang berbeda tidak diubah/);
    assert.equal(r.tombol('Simpan murid lain'), undefined);
    await r.jalankan(() => r.a().simpanPerubahan());
    assert.deepEqual(tulisan(s, 'update'), []);
    assert.equal(s.baris.j2.a.status, 9);
  });

  it('memilih sadar tetap bisa mengganti, dengan jam yang disebut', async () => {
    const { s, r } = await siapkan();
    await r.jalankan(() => r.a().simpanSisanya());
    r.pilih('a', 'H');
    assert.deepEqual(r.a().akanBerubah, [{ id: 'a', ke: [2] }]);
    await r.jalankan(() => r.a().simpanPerubahan());
    assert.equal(s.baris.j2.a.status, 1);
    assert.equal(r.a().beda, null);
  });

  it('beda yang muncul sesudah 409 ikut disebut', async () => {
    const { s, r } = await siapkan();
    s.baris.j1.b = { status: 3, catatan: null };
    s.baris.j2.b = { status: 3, catatan: null };
    await r.jalankan(() => r.a().simpanSisanya());
    assert.deepEqual(r.a().beda.map((b) => b.nama).sort(), ['Murid A', 'Murid B']);
    assert.equal(r.a().kotor, false);
  });
});

describe('uji tulis dan tinjauan: perbaikan sempit', () => {
  it('ringkasan per jam bila nilainya tidak sama', async () => {
    const s = serverTiruan({ isi: { j1: { a: 1, b: 1 }, j2: { a: 9, b: 1 } } });
    const r = await layar(s, berjurnal());
    const teks = r.teks();
    assert.match(teks, /Jam ke 1\s*2Hadir0Izin0Sakit0Tanpa keterangan/);
    assert.match(teks, /Jam ke 2\s*1Hadir0Izin0Sakit1Tanpa keterangan/);
  });

  it('pesan 409 tidak menyuruh memuat ulang daftar', () => {
    for (const [kode, message] of [
      ['ABSENSI_SUDAH_BERBEDA', 'Sebagian absensi sudah terisi dengan data berbeda. Muat ulang daftar.'],
      ['ABSENSI_BERBEDA', 'Absensi murid sudah diubah di tempat lain sejak daftar dimuat. Muat ulang daftar.'],
    ]) {
      const { pesan } = m.galat.uraiGalat(galat(409, { kode, message }));
      assert.doesNotMatch(pesan, /Muat ulang/);
      assert.match(pesan, /absensi/i);
    }
  });

  it('penolakan sebagian menyebut murid dan jam', async () => {
    const s = serverTiruan({ isi: penuh });
    const asli = s.api.update;
    s.api.update = async (...x) => {
      await asli(...x);
      return { summary: { updated: 2, locked: 1, invalid: 1 }, results: [{ id: 'j2:b', status: 'invalid' }, { id: 'j1:a', status: 'locked' }] };
    };
    const r = await layar(s, berjurnal());
    r.pilih('a', 'S');
    r.pilih('b', 'I');
    await r.jalankan(() => r.a().simpanPerubahan());
    assert.match(r.a().hasil.pesan, /1 isian ditolak server.*Murid B \(jam ke 2\)/);
    assert.match(r.a().hasil.pesan, /terkunci absensi harian.*Murid A \(jam ke 1\)/);
  });

  it('label kartu untuk isian tersimpan sama dengan yang bisa dilakukan', () => {
    const b = { ...berjurnal({ izin_guru: true, keadaan: 'selesai' }), jadwal_ids: ['j1', 'j2'] };
    assert.equal(m.kartu.susunJadwal({ data: [b], hari: {}, meta: {} }, '2026-12-16').baris[0].aksi, 'Ubah isian');
  });
});
