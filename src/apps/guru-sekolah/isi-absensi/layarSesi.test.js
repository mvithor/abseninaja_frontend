// Sambungan LayarSesi dengan hook absensi dan jurnal sungguhan. Tolok ukur (keputusan pemilik 17 Des): web mengisi dan
// mengubah seperti aplikasi ponsel; yang ditahan hanya yang akan menimpa atau menghapus tanpa sepengetahuan guru.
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
  const buka = async (teks) => { tombol(teks).props.onClick(); r.gambar(); await r.tunggu(); };
  const jalankan = async (fn) => { await fn(); await r.tunggu(); };
  const pilih = (id, label) => { a().pilih(a().murid.find((x) => x.id === id), label); r.gambar(); };
  const semuaHadir = () => { a().semuaHadir(false); r.gambar(); };
  return { ...r, a, j, tombol, buka, jalankan, pilih, semuaHadir, muat };
};
const tulisan = (s, jenis) => s.tulis.filter(([x]) => !jenis || x === jenis).map(([, badan]) => badan);
const penuh = { j1: { a: 1, b: 1 }, j2: { a: 1, b: 1 } };
const jamPenuh = (satu = {}, dua = {}) => [
  jamKe(1, { absensi_sudah_diisi: true, ...satu }), jamKe(2, { absensi_sudah_diisi: true, ...dua }),
];
const terisi = (lain = {}) => blok({ absensi_sudah_diisi: true, ...lain });

describe('setara ponsel: yang tersimpan tetap dapat diubah', () => {
  it('sesi tertutup: absensi tersimpan bisa diubah', async () => {
    const s = serverTiruan({ isi: penuh });
    const r = await layar(s, terisi({ keadaan: 'tertutup', jurnal_sudah_diisi: true, jurnal_id: 'u' }));
    assert.equal(Boolean(r.a().bacaSaja), false);
    r.pilih('a', 'S');
    await r.jalankan(() => r.a().simpanPerubahan());
    assert.equal(tulisan(s, 'update').length, 1);
  });

  it('sesi tertutup atau guru tercatat izin: jurnal tersimpan bisa diubah', async () => {
    for (const lain of [{ keadaan: 'tertutup' }, { izin_guru: true }]) {
      const s = serverTiruan({ isi: penuh });
      s.jurnalRinci.u = jurnalTersimpan({ materi: 'Lama' });
      const r = await layar(s, terisi({ jurnal_sudah_diisi: true, jurnal_id: 'u', ...lain }));
      await r.buka('Jurnal');
      r.j().ubah({ materi: 'Baru' });
      r.gambar();
      await r.jalankan(() => r.j().simpan());
      assert.deepEqual(tulisan(s, 'ubahJurnal'), [{ id: 'u', materi: 'Baru' }], JSON.stringify(lain));
    }
  });

  it('guru tercatat izin: penolakan server ditampilkan dan pilihan tetap ada', async () => {
    const s = serverTiruan({ isi: penuh });
    s.tolak['absensi-mapel/update'] = () => galat(409, { message: 'Tidak bisa mengubah absensi: status guru Izin.' });
    const r = await layar(s, terisi({ izin_guru: true, keadaan: 'selesai', jurnal_sudah_diisi: true, jurnal_id: 'u' }));
    r.pilih('a', 'S');
    await r.jalankan(() => r.a().simpanPerubahan());
    assert.match(r.a().hasil.pesan, /status guru Izin/);
    assert.equal(r.a().kotor, true);
  });

  it('server lama, blok dua jam yang terlewat: isian pertama tetap dikirim, server yang memutuskan', async () => {
    const s = serverTiruan();
    const r = await layar(s, blok({ keadaan: 'terlewat_boleh_dilengkapi', jurnal_sudah_diisi: true, jurnal_id: 'u' }));
    r.semuaHadir();
    await r.jalankan(() => r.a().kirimPertama());
    assert.deepEqual(tulisan(s, 'submit').map((x) => x.apply_block), [true]);
  });

  it('jurnal tersimpan boleh diubah walau materi dikosongkan selama catatan berisi', async () => {
    const s = serverTiruan({ isi: penuh });
    s.jurnalRinci.u = jurnalTersimpan({ materi: 'Lama' });
    const r = await layar(s, terisi({ jurnal_sudah_diisi: true, jurnal_id: 'u' }));
    await r.buka('Jurnal');
    r.j().ubah({ materi: '', catatan: 'Rapat' });
    r.gambar();
    await r.jalankan(() => r.j().simpan());
    assert.deepEqual(tulisan(s, 'ubahJurnal'), [{ id: 'u', materi: '', catatan: 'Rapat' }]);
  });
});

describe('akun berganti di tengah operasi', () => {
  it('ubah absensi: sesudah baca ulang tidak ada PUT dan hasil diabaikan', async () => {
    const s = serverTiruan({ isi: penuh });
    const r = await layar(s, terisi({ jurnal_sudah_diisi: true, jurnal_id: 'u' }));
    r.pilih('a', 'S');
    s.saat['absensi-mapel/id-list'] = () => m.sesi.naikkanGenerasiSesi();
    await r.jalankan(() => r.a().simpanPerubahan());
    assert.deepEqual(s.tulis, []);
    assert.equal(r.a().hasil, null);
  });

  it('isian pertama per jam: jam berikutnya tidak dikirim', async () => {
    const s = serverTiruan({ isi: { j1: { a: 1, b: 1 } } });
    s.blokIds = ['j1', 'j2', 'j3'];
    s.baris.j3 = {};
    const r = await layar(s, terisi({ jam: [jamKe(1, { absensi_sudah_diisi: true }), jamKe(2), jamKe(3)] }));
    r.semuaHadir();
    s.saat['absensi-mapel/submit'] = () => m.sesi.naikkanGenerasiSesi();
    await r.jalankan(() => r.a().kirimPertama());
    assert.equal(tulisan(s, 'submit').length, 1);
    assert.equal(r.muat.length, 0);
  });

  it('ubah jurnal: sesudah baca ulang tidak ada PUT', async () => {
    const s = serverTiruan({ isi: penuh });
    s.jurnalRinci.u = jurnalTersimpan({ materi: 'Lama' });
    const r = await layar(s, terisi({ jurnal_sudah_diisi: true, jurnal_id: 'u' }));
    await r.buka('Jurnal');
    r.j().ubah({ materi: 'Baru' });
    r.gambar();
    s.saat['jurnal-harian/u'] = () => m.sesi.naikkanGenerasiSesi();
    await r.jalankan(() => r.j().simpan());
    assert.deepEqual(s.tulis, []);
  });
});

describe('akses sesi dicabut', () => {
  it('403 pada tulis: data murid tidak ditampilkan lagi', async () => {
    const s = serverTiruan({ isi: penuh });
    s.tolak['absensi-mapel/update'] = () => galat(403, { message: 'ditolak' });
    const r = await layar(s, terisi({ jurnal_sudah_diisi: true, jurnal_id: 'u' }));
    r.pilih('a', 'S');
    await r.jalankan(() => r.a().simpanPerubahan());
    assert.equal(r.a(), undefined);
    assert.notEqual(cariNama(r.nilai(), 'TanpaAkses'), null);
  });

  it('403 pada muat daftar: sama', async () => {
    const s = serverTiruan();
    s.tolak['absensi-mapel/roster'] = () => galat(403);
    const r = await layar(s);
    assert.notEqual(cariNama(r.nilai(), 'TanpaAkses'), null);
  });

  it('403 pilihan milik guru lain bukan pencabutan akses', async () => {
    const s = serverTiruan({ isi: penuh });
    s.jurnalRinci.u = jurnalTersimpan({ materi: 'Lama' });
    s.tolak['jurnal-harian/u'] = (badan) => (badan ? galat(403, { kode: 'PILIHAN_BUKAN_PEMBUAT', message: 'Hanya pembuat.' }) : null);
    const r = await layar(s, terisi({ jurnal_sudah_diisi: true, jurnal_id: 'u' }));
    await r.buka('Jurnal');
    r.j().ubah({ materi: 'Baru' });
    r.gambar();
    await r.jalankan(() => r.j().simpan());
    assert.match(r.j().hasil.pesan, /pembuat/);
  });

  const halaman = (keadaan) => {
    globalThis.__uji = {
      location: { pathname: '/x', search: '?sesi=j1' }, state: { user: { userId: 7, timezone: 'Asia/Jakarta' } },
      useQuery: () => ({ refetch: () => {}, ...keadaan.jadwal }),
    };
    let pohon;
    const l = renderDangkal(() => { pohon = m.halaman.default({}); return pohon; });
    return { pohon: () => pohon, gambar: () => l.render() };
  };
  const jadwal = (data) => ({ isFetchedAfterMount: true, isSuccess: true, data: { data, meta: { tanggal: '2026-12-16' } } });
  const BLOK = blok();

  it('sesi hilang dari jadwal hari yang sama: data murid dilepas', () => {
    const keadaan = { jadwal: jadwal([BLOK]) };
    const h = halaman(keadaan);
    assert.equal(h.pohon().type.name, 'LayarSesi');
    keadaan.jadwal = jadwal([]);
    h.gambar();
    assert.notEqual(h.pohon().type.name, 'LayarSesi');
    assert.match(cariNama(h.pohon(), 'Kosong').props.pesan, /tidak lagi ada di jadwal/);
  });

  it('jadwal 403 atau layar sesi melapor dicabut: sama', () => {
    const h = halaman({ jadwal: jadwal([BLOK]) });
    h.pohon().props.onDicabut();
    h.gambar();
    assert.notEqual(cariNama(h.pohon(), 'TanpaAkses'), null);
    const lain = { jadwal: jadwal([BLOK]) };
    const h2 = halaman(lain);
    lain.jadwal = { isFetchedAfterMount: true, isSuccess: true, data: null };
    h2.gambar();
    assert.notEqual(cariNama(h2.pohon(), 'TanpaAkses'), null);
  });
});

describe('status dan kunci dari server', () => {
  it('izin yang batal sesudah 409: murid itu diminta dipilih ulang, tidak terbawa', async () => {
    const s = serverTiruan();
    s.harian = { a: 2 };
    const r = await layar(s);
    r.pilih('b', 'H');
    s.tolak['absensi-mapel/submit'] = () => galat(409, {
      kode: 'ABSENSI_SUDAH_BERBEDA', message: 'm', konflik: [{ jadwal_pelajaran_id: 'j1', siswa_id: 'b' }],
    });
    s.baris.j1.b = { status: 3, catatan: null };
    await r.jalankan(() => r.a().kirimPertama());
    s.harian = {};
    delete s.tolak['absensi-mapel/submit'];
    s.tulis.length = 0;
    await r.jalankan(() => r.a().simpanSisanya());
    assert.deepEqual(s.tulis, []);
    assert.match(r.a().hasil.pesan, /Murid A/);
    r.pilih('a', 'H');
    await r.jalankan(() => r.a().simpanSisanya());
    assert.deepEqual(tulisan(s, 'submit').flatMap((x) => x.entries.filter((e) => e.siswa_id === 'a').map((e) => e.status_kehadiran_id)), [1, 1]);
  });

  it('Tandai semua hadir tidak mengisi murid yang terkunci', async () => {
    const s = serverTiruan();
    s.harian = { a: 2 };
    const r = await layar(s);
    r.semuaHadir();
    assert.equal(r.a().draf.a, undefined);
  });

  it('jam yang kosong tidak mewarisi status jam yang sudah berisi', async () => {
    const s = serverTiruan({ isi: { j1: { a: 3, b: 1 } } });
    const r = await layar(s, terisi({ jam: [jamKe(1, { absensi_sudah_diisi: true }), jamKe(2)] }));
    assert.deepEqual(r.a().murid.map((x) => x.statusId), [null, null]);
    r.pilih('b', 'H');
    await r.jalankan(() => r.a().kirimPertama());
    assert.deepEqual(s.tulis, []);
    assert.match(r.a().hasil.pesan, /1 murid/);
  });

  it('blok yang dipecah server: kiriman jam kosong tidak berubah menjadi kiriman blok atas jam yang sudah berisi', async () => {
    const s = serverTiruan({ isi: { j1: { a: 1, b: 1 } } });
    s.blokIds = ['j2'];
    const r = await layar(s, terisi({ jam: [jamKe(1, { absensi_sudah_diisi: true }), jamKe(2)] }));
    r.semuaHadir();
    await r.jalankan(() => r.a().kirimPertama());
    assert.deepEqual(tulisan(s, 'submit').map((x) => [x.jadwal_pelajaran_id, x.apply_block]), [['j2', false]]);
  });

  it('simpan murid lain menghitung per murid dan jam: jam yang baru sebagian berisi ikut dilengkapi', async () => {
    const s = serverTiruan();
    const r = await layar(s);
    r.semuaHadir();
    s.tolak['absensi-mapel/submit'] = () => galat(409, {
      kode: 'ABSENSI_SUDAH_BERBEDA', message: 'm', konflik: [{ jadwal_pelajaran_id: 'j2', siswa_id: 'a' }],
    });
    s.baris.j2.a = { status: 3, catatan: null };
    await r.jalankan(() => r.a().kirimPertama());
    delete s.tolak['absensi-mapel/submit'];
    s.tulis.length = 0;
    // Jadwal dimuat ulang: jam 2 sudah "berabsensi" walau baru satu murid.
    r.ganti({ blok: blok({ absensi_sudah_diisi: true, jam: [jamKe(1), jamKe(2, { absensi_sudah_diisi: true })] }) });
    await r.tunggu();
    await r.jalankan(() => r.a().simpanSisanya());
    assert.deepEqual(tulisan(s, 'submit').map((x) => [x.jadwal_pelajaran_id, x.entries.map((e) => e.siswa_id)]), [['j1', ['a', 'b']], ['j2', ['b']]]);
  });

  it('jam yang ditolak bukan KBM tetap diketahui walau jam berikutnya gagal', async () => {
    const s = serverTiruan({ isi: { j1: { a: 1, b: 1 } } });
    s.blokIds = ['j1', 'j2', 'j3', 'j4'];
    s.baris.j3 = {};
    s.baris.j4 = {};
    const r = await layar(s, terisi({ jam: [jamKe(1, { absensi_sudah_diisi: true }), jamKe(2), jamKe(3), jamKe(4)] }));
    r.semuaHadir();
    s.tolak['absensi-mapel/submit'] = (badan) => ({
      j2: galat(409, { kode: 'JAM_BUKAN_KBM', message: 'Jam bukan KBM.' }), j4: galat(429),
    }[badan.jadwal_pelajaran_id] ?? null);
    await r.jalankan(() => r.a().kirimPertama());
    delete s.tolak['absensi-mapel/submit'];
    s.tulis.length = 0;
    await r.jalankan(() => r.a().kirimPertama());
    assert.deepEqual(tulisan(s, 'submit').map((x) => x.jadwal_pelajaran_id), ['j4']);
  });

  it('jam yang menurut server tidak dapat menerima absensi tidak ditawarkan', async () => {
    const s = serverTiruan({ isi: { j1: { a: 1, b: 1 } } });
    const jam = [jamKe(1, { absensi_sudah_diisi: true }), jamKe(2, { bisa_diisi_absensi: false, bisa_diisi_jurnal: true })];
    const r = await layar(s, terisi({ jam, jurnal_sudah_diisi: true }));
    await r.buka('Absensi murid');
    assert.equal(r.a().mode, 'ubah');
    assert.deepEqual(r.a().jam.filter((x) => !x.absensi && x.bisaAbsensi), []);
  });
});

describe('isian yang belum dikirim tidak hilang', () => {
  const dua = () => {
    const s = serverTiruan({ isi: penuh });
    s.jurnalRinci['u-j1'] = jurnalTersimpan({ materi: 'Jam satu' });
    return s;
  };

  it('klik tombol jam jurnal yang sedang aktif tidak membuang draf', async () => {
    const r = await layar(dua(), terisi({ jam: jamPenuh({ jurnal_id: 'u-j1' }) }));
    r.j().ubah({ materi: 'Sedang diketik' });
    r.gambar();
    await r.buka('Jam ke 2 (belum diisi)');
    assert.equal(r.j().isi.materi, 'Sedang diketik');
  });

  it('mengetik pada sasaran baru tidak menimpa isian lama yang belum diputuskan', async () => {
    const s = dua();
    const r = await layar(s, terisi({ jam: jamPenuh({ jurnal_id: 'u-j1' }) }));
    r.j().ubah({ materi: 'Untuk jam dua' });
    r.gambar();
    // Jurnal jam 2 ternyata dibuat di tempat lain.
    s.jurnalRinci['u-j2'] = jurnalTersimpan({ materi: 'Dari ponsel' });
    r.ganti({ blok: terisi({ jam: jamPenuh({ jurnal_id: 'u-j1' }, { jurnal_id: 'u-j2' }) }) });
    await r.tunggu();
    r.j().ubah({ catatan: 'Catatan lain' });
    r.gambar();
    assert.deepEqual(r.j().tertunda, { materi: 'Untuk jam dua' });
  });
});
