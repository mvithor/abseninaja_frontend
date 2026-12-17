// Koreksi satu jam pada blok (keputusan pemilik 17 Des: web setara ponsel, yang dapat mengubah satu jam saja). Bawaan
// tetap seluruh blok; yang dikirim hanya jam yang dipilih, dan isian tidak terbawa diam-diam antar pilihan jam.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { blok, jamKe, pasang, serverTiruan } from './ujiServer.js';

let m;
before(async () => {
  globalThis.window = Object.assign(new EventTarget(), {
    location: { href: 'http://web.tiruan/x', origin: 'http://web.tiruan', pathname: '/x' },
    history: { length: 3, state: null, pushState: () => {}, back: () => {}, go: () => {} },
  });
  globalThis.document = new EventTarget();
  m = await muatModulUji(
    { halaman: 'src/views/apps/guru-sekolah/IsiAbsensiPage.jsx', panel: 'src/apps/guru-sekolah/isi-absensi/PanelAbsensi.jsx' },
    { tiruan: { 'utils/axiosInstance$': 'module.exports = new Proxy({}, { get: (_, k) => (...a) => globalThis.__klien[k](...a) });' } },
  );
});

const layar = async (s, b) => {
  globalThis.__klien = s.klien;
  const r = pasang(m.halaman.LayarSesi, { blok: b, tanggal: '2026-12-16', userId: 7, onMuatJadwal: () => {} });
  await r.tunggu();
  const a = () => cariNama(r.nilai(), 'PanelAbsensi')?.props.a;
  const j = () => cariNama(r.nilai(), 'PanelJurnal')?.props.j;
  const panel = () => {
    let pohon;
    renderDangkal(() => { pohon = m.panel.default({ a: a() }); return pohon; }).bongkar();
    return pohon;
  };
  const teks = () => teksPohon(panel());
  const tombol = (t) => cariSemua(panel(), (e) => e.type === 'button' && teksPohon(e) === t)[0];
  const tekan = async (t) => { tombol(t).props.onClick(); r.gambar(); await r.tunggu(); };
  const jalankan = async (fn) => { await fn(); await r.tunggu(); };
  const pilih = (id, label) => { a().pilih(a().murid.find((x) => x.id === id), label); r.gambar(); };
  return { ...r, a, j, teks, tombol, tekan, jalankan, pilih };
};
const tulisan = (s, jenis) => s.tulis.filter(([x]) => x === jenis).map(([, badan]) => badan);
const penuh = { j1: { a: 1, b: 1 }, j2: { a: 1, b: 1 } };
const tersimpan = (lain = {}) => blok({ absensi_sudah_diisi: true, jurnal_sudah_diisi: true, jurnal_id: 'u', ...lain });
const jamKosong = () => [jamKe(1, { bisa_diisi: true }), jamKe(2, { bisa_diisi: true })];

describe('koreksi satu jam pada blok', () => {
  it('bawaan seluruh blok: tombol jam tampil dan perubahan ditulis ke semua jam', async () => {
    const s = serverTiruan({ isi: penuh });
    const r = await layar(s, tersimpan());
    assert.equal(r.tombol('Seluruh blok').props['aria-pressed'], true);
    assert.equal(r.tombol('Jam ke 1').props['aria-pressed'], false);
    assert.equal(r.tombol('Jam ke 2').props['aria-pressed'], false);
    r.pilih('a', 'S');
    await r.jalankan(() => r.a().simpanPerubahan());
    assert.deepEqual(tulisan(s, 'update')[0].entries.map((e) => e.absensi_mapel_id).sort(), ['j1:a', 'j2:a']);
  });

  it('satu jam dipilih: keterangan, ringkasan, dan kiriman hanya jam itu', async () => {
    const s = serverTiruan({ isi: { j1: { a: 1, b: 1 }, j2: { a: 3, b: 1 } } });
    const r = await layar(s, tersimpan());
    await r.tekan('Jam ke 2');
    assert.match(r.teks(), /Pilihan di sini berlaku untuk jam ke 2\./);
    assert.doesNotMatch(r.teks(), /Jam ke 2 belum berisi|Berbeda antar jam|belum berisi absensi/);
    assert.deepEqual(r.a().murid.map((x) => [x.id, x.statusId]), [['a', 3], ['b', 1]]);
    r.pilih('a', 'H');
    assert.match(r.teks(), /Yang akan diubah saat disimpan: jam ke 2 \(1 murid\)\./);
    r.pilih('b', 'I');
    await r.jalankan(() => r.a().simpanPerubahan());
    assert.deepEqual(tulisan(s, 'update')[0].entries, [
      { absensi_mapel_id: 'j2:a', status_kehadiran_id: 1 }, { absensi_mapel_id: 'j2:b', status_kehadiran_id: 2 },
    ]);
    assert.deepEqual(tulisan(s, 'update')[0].sebelumnya, [
      { siswa_id: 'a', status_kehadiran_id: 3 }, { siswa_id: 'b', status_kehadiran_id: 1 },
    ]);
    assert.equal(s.baris.j1.b.status, 1);
    assert.equal(r.a().hasil.pesan, 'Absensi jam ke 2 tersimpan.');
    assert.equal(r.a().jamPilih, 'j2');
  });

  it('isian yang belum disimpan menahan ganti jam, dan sesudah dibatalkan tidak terbawa', async () => {
    const s = serverTiruan({ isi: penuh });
    const r = await layar(s, tersimpan());
    r.pilih('a', 'S');
    assert.equal(r.tombol('Jam ke 2').props.disabled, true);
    assert.match(r.teks(), /Simpan atau batalkan perubahan dulu untuk berganti jam\./);
    r.a().gantiJam('j2');
    r.gambar();
    assert.equal(r.a().jamPilih, null);
    await r.tekan('Batalkan perubahan');
    await r.tekan('Jam ke 2');
    assert.deepEqual(r.a().draf, {});
    assert.equal(r.a().kotor, false);
  });

  it('nilai jam terpilih yang berubah di server dilaporkan; jam lain tidak ikut diperiksa', async () => {
    const s = serverTiruan({ isi: penuh });
    const r = await layar(s, tersimpan());
    await r.tekan('Jam ke 2');
    r.pilih('a', 'S');
    s.baris.j1.a.status = 9;
    s.baris.j2.a.status = 2;
    await r.jalankan(() => r.a().simpanPerubahan());
    assert.equal(tulisan(s, 'update').length, 0);
    assert.deepEqual(r.a().selisih.map((x) => [x.id, x.jam.map((j) => j.ke)]), [['a', [2]]]);
  });

  it('pilihan jam di absensi tidak mengubah ringkasan tidak hadir dan sasaran pada jurnal', async () => {
    const s = serverTiruan({ isi: { j1: { a: 3, b: 1 }, j2: { a: 1, b: 1 } } });
    const r = await layar(s, blok({ absensi_sudah_diisi: true, keadaan: 'terlewat_boleh_dilengkapi' }));
    const tab = async (t) => {
      cariSemua(r.nilai(), (e) => e.type === 'button' && teksPohon(e) === t)[0].props.onClick();
      r.gambar();
      await r.tunggu();
    };
    const jurnal = () => cariNama(r.nilai(), 'PanelJurnal')?.props;
    const awal = jurnal().tidakHadir;
    assert.deepEqual(awal.map((x) => x.id), ['a']);
    await tab('Absensi murid');
    await r.tekan('Jam ke 2');
    await tab('Jurnal');
    assert.deepEqual(jurnal().tidakHadir, awal);
    r.j().ubah({ materi: 'Baru' });
    r.gambar();
    await r.jalankan(() => r.j().simpan());
    assert.equal(tulisan(s, 'kirimJurnal')[0].apply_block, true);
  });

  it('blok satu jam tidak menawarkan pemilih jam', async () => {
    const s = serverTiruan({ isi: { j1: { a: 1, b: 1 } } });
    const r = await layar(s, tersimpan({ jadwal_ids: ['j1'] }));
    assert.equal(r.tombol('Seluruh blok'), undefined);
    assert.equal(r.tombol('Jam ke 1'), undefined);
  });
});

describe('isian pertama satu jam', () => {
  const baru = () => blok({ jam: jamKosong() });

  it('bawaan seluruh blok: satu kiriman apply_block', async () => {
    const s = serverTiruan();
    const r = await layar(s, baru());
    assert.equal(r.tombol('Seluruh blok').props['aria-pressed'], true);
    r.a().semuaHadir(false);
    r.gambar();
    await r.jalankan(() => r.a().kirimPertama());
    assert.deepEqual(tulisan(s, 'submit').map((x) => [x.jadwal_pelajaran_id, x.apply_block]), [['j1', true]]);
  });

  it('satu jam dipilih: apply_block false untuk jam itu, dan jurnal mengikuti jam itu', async () => {
    const s = serverTiruan();
    const r = await layar(s, baru());
    await r.tekan('Jam ke 2');
    assert.match(r.teks(), /Mengisi jam ke 2 saja\./);
    assert.deepEqual(r.a().sasaran, ['j2']);
    r.a().semuaHadir(false);
    r.gambar();
    await r.jalankan(() => r.a().kirimPertama());
    assert.deepEqual(tulisan(s, 'submit').map((x) => [x.jadwal_pelajaran_id, x.apply_block]), [['j2', false]]);
    assert.deepEqual(Object.keys(s.baris.j1), []);
    r.j().ubah({ materi: 'Baru' });
    r.gambar();
    await r.jalankan(() => r.j().simpan());
    const [jurnal] = tulisan(s, 'kirimJurnal');
    assert.deepEqual([jurnal.jadwal_pelajaran_id, jurnal.apply_block], ['j2', false]);
  });

  it('pesan sesudah isian satu jam menyebut jamnya dan tidak menyebut jam lain sebagai gagal', async () => {
    const s = serverTiruan();
    const r = await layar(s, baru());
    await r.tekan('Jam ke 1');
    r.a().semuaHadir(false);
    r.gambar();
    await r.jalankan(() => r.a().kirimPertama());
    cariSemua(r.nilai(), (e) => e.type === 'button' && teksPohon(e) === 'Absensi murid')[0].props.onClick();
    r.gambar();
    await r.tunggu();
    assert.equal(r.a().hasil.pesan, 'Absensi jam ke 1 tersimpan.');
    assert.equal(r.a().jamPilih, null);
  });

  it('isian di layar menahan ganti jam sampai dibatalkan', async () => {
    const s = serverTiruan();
    const r = await layar(s, baru());
    await r.tekan('Jam ke 1');
    r.pilih('a', 'S');
    assert.equal(r.tombol('Jam ke 2').props.disabled, true);
    assert.equal(r.tombol('Seluruh blok').props.disabled, true);
    await r.tekan('Batalkan perubahan');
    await r.tekan('Jam ke 2');
    assert.deepEqual(r.a().draf, {});
    assert.equal(tulisan(s, 'submit').length, 0);
  });
});
