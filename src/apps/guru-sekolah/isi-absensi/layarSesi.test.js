// Layar satu sesi dengan hook absensi dan jurnal sungguhan. Web hanya untuk isian pertama (keputusan pemilik 17 Des):
// absensi dikirim bila semua jam blok belum berbaris, jurnal bila blok belum berjurnal dan absensinya lengkap; selain itu
// baca saja dan diarahkan ke ponsel. Tidak ada PUT.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, teksPohon } from '../../../utils/ujiKomponen.js';
import { blok, galat, jamBaruKe, jamKe, jurnalTersimpan, pasang, serverTiruan } from './ujiServer.js';

let m;
before(async () => {
  globalThis.window = Object.assign(new EventTarget(), {
    location: { href: 'http://web.tiruan/x', origin: 'http://web.tiruan', pathname: '/x' },
    history: { length: 3, state: null, pushState: () => {}, back: () => {}, go: () => {} },
  });
  globalThis.document = new EventTarget();
  m = await muatModulUji(
    { halaman: 'src/views/apps/guru-sekolah/IsiAbsensiPage.jsx', sesi: 'src/utils/cacheSesi.js' },
    { tiruan: { 'utils/axiosInstance$': 'module.exports = new Proxy({}, { get: (_, k) => (...a) => globalThis.__klien[k](...a) });' } },
  );
});

const layar = async (s, b = blok()) => {
  globalThis.__klien = s.klien;
  const muat = [];
  const r = pasang(m.halaman.LayarSesi, { blok: b, tanggal: '2026-12-16', userId: 7, onMuatJadwal: () => muat.push(1) });
  await r.tunggu();
  const a = () => cariNama(r.nilai(), 'PanelAbsensi')?.props.a;
  const j = () => cariNama(r.nilai(), 'PanelJurnal')?.props.j;
  const tombol = (teks) => cariSemua(r.nilai(), (e) => e.type === 'button' && teksPohon(e) === teks)[0];
  // Sesudah tersimpan layar berpindah ke Jurnal; kembali ke Absensi untuk memeriksa daftar.
  const bukaAbsensi = async () => {
    tombol('Absensi murid').props.onClick();
    r.gambar();
    await r.tunggu();
  };
  const bukaJurnal = async () => {
    tombol('Jurnal').props.onClick();
    r.gambar();
    await r.tunggu();
  };
  const simpan = async () => {
    await a().kirimPertama();
    await r.tunggu();
  };
  const isiSemua = async () => {
    a().semuaHadir(false);
    r.gambar();
    await simpan();
  };
  return { ...r, a, j, tombol, bukaAbsensi, bukaJurnal, simpan, isiSemua, muat };
};
const terkirim = (s) => s.tulis.map(([rute, x]) => [rute, x.jadwal_pelajaran_id, x.apply_block, x.jadwal_ids]);
const lengkap = { j1: { a: 1, b: 1 }, j2: { a: 1, b: 1 } };
const terisi = (lain = {}) => blok({ absensi_sudah_diisi: true, ...lain });

describe('absensi: isian pertama', () => {
  it('server lama: satu kiriman per jam yang diperlihatkan, tidak pernah kiriman blok', async () => {
    const s = serverTiruan();
    const r = await layar(s);
    await r.isiSemua();
    assert.deepEqual(terkirim(s), [['submit', 'j1', false, undefined], ['submit', 'j2', false, undefined]]);
    await r.bukaAbsensi();
    assert.equal(r.a().mode, 'lihat');
  });

  it('server baru: satu kiriman blok yang mengikat jam yang diperlihatkan', async () => {
    const s = serverTiruan();
    const r = await layar(s, blok({ jam: [jamBaruKe(1), jamBaruKe(2)] }));
    await r.isiSemua();
    assert.deepEqual(terkirim(s), [['submit', 'j1', true, ['j1', 'j2']]]);
    await r.bukaAbsensi();
    assert.equal(r.a().hasil.jenis, 'berhasil');
  });

  it('jam[] tanpa kelayakan terpisah (belum menerima jadwal_ids): tetap per jam', async () => {
    const s = serverTiruan();
    const r = await layar(s, blok({ jam: [jamKe(1), jamKe(2)] }));
    await r.isiSemua();
    assert.deepEqual(terkirim(s), [['submit', 'j1', false, undefined], ['submit', 'j2', false, undefined]]);
  });

  it('jam lain sudah berisi saat disimpan: tidak ada yang dikirim, layar menjadi baca saja', async () => {
    const s = serverTiruan();
    const r = await layar(s);
    r.a().semuaHadir(false);
    r.gambar();
    s.baris.j2.a = { status: 3, catatan: null };
    await r.simpan();
    assert.deepEqual(s.tulis, []);
    assert.equal(r.a().mode, 'lihat');
    assert.match(r.a().hasil.pesan, /sudah diisi.*aplikasi ponsel/);
  });

  it('izin harian dibatalkan sesudah dimuat: tidak terbawa, harus dipilih ulang', async () => {
    const s = serverTiruan();
    s.harian.a = 2;
    const r = await layar(s);
    r.a().semuaHadir(false);
    r.gambar();
    delete s.harian.a;
    await r.simpan();
    assert.deepEqual(s.tulis, []);
    await r.simpan();
    assert.deepEqual(s.tulis, []);
    assert.match(r.a().hasil.pesan, /1 murid yang belum dipilih/);
    r.a().pilih(r.a().murid[0], 'S');
    r.gambar();
    await r.simpan();
    assert.deepEqual(s.tulis[0][1].entries, [{ siswa_id: 'a', status_kehadiran_id: 3 }, { siswa_id: 'b', status_kehadiran_id: 1 }]);
  });

  it('susunan jam berubah sesudah dibuka: tidak ada yang dikirim', async () => {
    const s = serverTiruan();
    const r = await layar(s);
    s.blokIds = ['j1', 'j2', 'j3'];
    await r.isiSemua();
    assert.deepEqual(s.tulis, []);
    assert.match(r.a().hasil.pesan, /Susunan jam/);
  });

  it('409 sudah diisi: tidak ada kiriman ulang, dimuat sebagai baca saja', async () => {
    const s = serverTiruan();
    s.tolak.submit = () => {
      s.baris.j1.a = { status: 3, catatan: null };
      return galat(409, { kode: 'ABSENSI_SUDAH_BERBEDA', message: 'Sudah diisi.', konflik: [] });
    };
    const r = await layar(s);
    await r.isiSemua();
    assert.equal(s.tulis.length, 1);
    assert.equal(r.a().mode, 'lihat');
    assert.equal(cariNama(r.nilai(), 'PanelAbsensi').props.a.kotor, false);
    assert.match(r.a().hasil.pesan, /aplikasi ponsel/);
  });

  it('gagal di jam kedua: jam yang tersimpan disebut, sisanya lewat ponsel', async () => {
    const s = serverTiruan();
    s.tolak.submit = ({ badan }) => (badan.jadwal_pelajaran_id === 'j2' ? galat(429) : null);
    const r = await layar(s);
    await r.isiSemua();
    assert.equal(r.a().mode, 'lihat');
    assert.match(r.a().hasil.pesan, /Jam ke 1 sudah tersimpan\. Jam ke 2 tidak tersimpan.*aplikasi ponsel/);
  });

  it('tersimpan tetapi daftar gagal dimuat ulang: layar tetap di Absensi, tidak memuat tanpa akhir', async () => {
    const s = serverTiruan();
    s.saat.submit = () => { s.tolak.idList = () => galat(500); };
    const r = await layar(s);
    await r.isiSemua();
    assert.equal(r.a().siap, false);
    assert.equal(r.a().hasil.jenis, 'berhasil');
    assert.equal(r.tombol('Jurnal').props.disabled, true);
    assert.match(teksPohon(r.nilai()), /Daftar absensi belum bisa dimuat/);
  });

  it('sesi berganti di tengah operasi: tidak ada kiriman dan tidak ada hasil', async () => {
    for (const rute of ['roster', 'idList']) {
      const s = serverTiruan();
      const r = await layar(s);
      s.saat[rute] = () => m.sesi.naikkanGenerasiSesi();
      await r.isiSemua();
      assert.deepEqual(s.tulis, [], rute);
      assert.equal(r.a().hasil, null, rute);
    }
  });

  it('sesi berganti sesudah jam pertama: jam berikutnya tidak dikirim', async () => {
    const s = serverTiruan();
    const r = await layar(s);
    s.saat.submit = () => m.sesi.naikkanGenerasiSesi();
    await r.isiSemua();
    assert.equal(s.tulis.length, 1);
    assert.equal(r.a().hasil, null);
  });

  it('salah satu jam tidak dapat diisi menurut server: tidak dikirim', async () => {
    const s = serverTiruan();
    const r = await layar(s, blok({ jam: [jamBaruKe(1), jamBaruKe(2, { bisa_diisi_absensi: false })] }));
    await r.isiSemua();
    assert.deepEqual(s.tulis, []);
    assert.match(r.a().tertutupKarena, /aplikasi ponsel/);
  });
});

describe('isian yang sudah ada hanya dilihat', () => {
  it('semua jam berisi: baca saja, tanpa kiriman apa pun', async () => {
    const s = serverTiruan({ isi: lengkap });
    const r = await layar(s, terisi());
    await r.bukaAbsensi();
    assert.equal(r.a().mode, 'lihat');
    r.a().pilih(r.a().murid[0], 'S');
    r.gambar();
    await r.simpan();
    assert.equal(r.a().kotor, false);
    assert.deepEqual(s.tulis, []);
  });

  it('jam sebagian berisi: tidak dilengkapi dari web dan jurnal tertutup', async () => {
    const s = serverTiruan({ isi: { j1: { a: 1, b: 1 } } });
    const r = await layar(s, terisi({ jam: [jamBaruKe(1, { absensi_sudah_diisi: true }), jamBaruKe(2)] }));
    await r.simpan();
    assert.deepEqual(s.tulis, []);
    assert.equal(r.tombol('Jurnal').props.disabled, true);
  });

  it('jurnal tersimpan: ditampilkan baca saja', async () => {
    const s = serverTiruan({ isi: lengkap });
    s.jurnalRinci.u1 = jurnalTersimpan({ materi: 'Materi ponsel' });
    const r = await layar(s, terisi({ jurnal_sudah_diisi: true, jurnal_id: 'u1' }));
    await r.bukaJurnal();
    assert.equal(r.j().isi.materi, 'Materi ponsel');
    assert.equal(r.j().bacaSaja, true);
    r.j().ubah({ materi: 'x' });
    r.gambar();
    await r.j().simpan();
    assert.equal(r.j().kotor, false);
    assert.deepEqual(s.tulis, []);
  });
});

describe('jurnal: isian pertama', () => {
  const siap = async (b = terisi(), s = serverTiruan({ isi: lengkap })) => {
    const r = await layar(s, b);
    await r.bukaJurnal();
    return { s, r };
  };
  const kirim = async (r) => {
    r.j().ubah({ materi: 'Materi web' });
    r.gambar();
    await r.j().simpan();
    await r.tunggu();
  };

  it('server lama: satu jurnal per jam yang diperlihatkan', async () => {
    const { s, r } = await siap();
    await kirim(r);
    assert.deepEqual(terkirim(s), [['kirimJurnal', 'j1', false, undefined], ['kirimJurnal', 'j2', false, undefined]]);
  });

  it('server baru: satu kiriman blok dengan jadwal_ids', async () => {
    const jam = [1, 2].map((n) => jamBaruKe(n, { absensi_sudah_diisi: true }));
    const { s, r } = await siap(terisi({ jam }));
    await kirim(r);
    assert.deepEqual(terkirim(s), [['kirimJurnal', 'j1', true, ['j1', 'j2']]]);
  });

  it('jurnal sudah dibuat di tempat lain: tidak dikirim, isian tadi masih terbaca', async () => {
    const { s, r } = await siap();
    s.jurnalAda = true;
    await kirim(r);
    assert.deepEqual(s.tulis, []);
    assert.equal(r.j().bacaSaja, true);
    assert.equal(r.j().tidakTerkirim.materi, 'Materi web');
    assert.match(r.j().hasil.pesan, /sudah diisi.*aplikasi ponsel/);
  });

  it('409 sudah diisi: tidak ada kiriman ulang', async () => {
    const { s, r } = await siap();
    s.tolak.kirimJurnal = () => galat(409, { message: 'Jurnal untuk sesi ini sudah diisi' });
    await kirim(r);
    await r.j().simpan();
    assert.equal(s.tulis.length, 1);
    assert.equal(r.j().bacaSaja, true);
    assert.equal(r.j().kotor, false);
  });

  it('absensi satu jam hilang saat disimpan: tidak dikirim', async () => {
    const { s, r } = await siap();
    s.baris.j2 = {};
    await kirim(r);
    assert.deepEqual(s.tulis, []);
  });

  it('server lama, absensi baru satu jam: layar tetap di Absensi dengan alasan yang benar', async () => {
    const r = await layar(serverTiruan({ isi: { j1: { a: 1, b: 1 } } }), terisi());
    assert.notEqual(r.a(), undefined);
    assert.equal(r.tombol('Jurnal').props.disabled, true);
    assert.match(teksPohon(r.nilai()), /Absensi semua jam belum tersimpan/);
    assert.doesNotMatch(teksPohon(r.nilai()), /Batas pengisian/);
  });

  it('sesi tertutup selagi mengetik: isian tetap tampil, tidak bisa dikirim, dan tetap dijaga', async () => {
    const { s, r } = await siap();
    r.j().ubah({ materi: 'Sedang diketik' });
    r.gambar();
    r.ganti({ blok: terisi({ keadaan: 'tertutup' }) });
    await r.tunggu();
    assert.equal(r.j().isi.materi, 'Sedang diketik');
    assert.equal(r.j().bacaSaja, true);
    assert.equal(r.j().kotor, true);
    await r.j().simpan();
    assert.deepEqual(s.tulis, []);
  });

  it('satu jam tidak dapat diisi jurnal menurut server: tanpa formulir', async () => {
    const jam = [jamBaruKe(1, { absensi_sudah_diisi: true }), jamBaruKe(2, { absensi_sudah_diisi: true, bisa_diisi_jurnal: false })];
    const r = await layar(serverTiruan({ isi: lengkap }), terisi({ jam }));
    assert.equal(r.tombol('Jurnal').props.disabled, true);
  });
});

describe('akses dicabut', () => {
  it('403 pada daftar murid: data murid tidak ditampilkan lagi', async () => {
    const s = serverTiruan({ isi: lengkap });
    s.tolak.idList = () => galat(403);
    const r = await layar(s, terisi({ jurnal_sudah_diisi: true }));
    assert.equal(cariNama(r.nilai(), 'PanelAbsensi'), null);
    assert.equal(cariNama(r.nilai(), 'PanelJurnal'), null);
    assert.notEqual(cariNama(r.nilai(), 'TanpaAkses'), null);
  });
});
