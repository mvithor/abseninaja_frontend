// Isi absensi dan jurnal saat ada guru pengganti: guru yang digantikan hanya melihat, 409 SESI_DIGANTIKAN menjadikan
// layar hanya baca dan memuat ulang, dan guru pengganti mengisi seperti biasa. Semua nama karangan.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, teksPohon } from '../../../utils/ujiKomponen.js';
import { blok, galat, jamKe, jurnalTersimpan, pasang, serverTiruan } from './ujiServer.js';

let m;
before(async () => {
  globalThis.window = Object.assign(new EventTarget(), {
    location: { href: 'http://web.tiruan/x', origin: 'http://web.tiruan', pathname: '/x' },
    history: { length: 3, state: null, pushState: () => {}, back: () => {}, go: () => {} },
  });
  globalThis.document = new EventTarget();
  m = await muatModulUji(
    { halaman: 'src/views/apps/guru-sekolah/IsiAbsensiPage.jsx' },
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
  const buka = async (teks) => {
    cariSemua(r.nilai(), (e) => e.type === 'button' && teksPohon(e) === teks)[0].props.onClick();
    r.gambar();
    await r.tunggu();
  };
  const jalankan = async (fn) => { await fn(); await r.tunggu(); };
  const catatan = () => cariSemua(r.nilai(), (e) => e.props.className === 'gp-note mute').map(teksPohon);
  return { ...r, a, j, buka, jalankan, catatan, muat };
};

const PIHAK = { pegawai_id: 2, nama: 'Guru Dua' };
const diganti = { peran: 'DIGANTIKAN', kelompok_id: 'g', pihak_lain: PIHAK, jadwal_ids: ['j1', 'j2'] };
const pengganti = { peran: 'PENGGANTI', kelompok_id: 'g', pihak_lain: { pegawai_id: 1, nama: 'Guru Satu' }, jadwal_ids: ['j1', 'j2'] };
const penuh = { j1: { a: 1, b: 1 }, j2: { a: 1, b: 1 } };
const terisi = (lain = {}) => blok({
  absensi_sudah_diisi: true,
  jam: [jamKe(1, { absensi_sudah_diisi: true }), jamKe(2, { absensi_sudah_diisi: true })],
  ...lain,
});
const semuaHadir = (r) => { r.a().semuaHadir(false); r.gambar(); };
const tolakDigantikan = () => galat(409, { kode: 'SESI_DIGANTIKAN', message: 'Sesi ini sudah digantikan oleh guru lain' });

describe('guru yang digantikan', () => {
  it('belum ada isian: tidak ada formulir, tidak ada tulisan, penggantinya disebut', async () => {
    const s = serverTiruan();
    const r = await layar(s, blok({ penggantian: diganti }));
    assert.equal(r.a(), undefined);
    assert.equal(cariNama(r.nilai(), 'Kosong').props.pesan, 'Sesi ini digantikan guru lain.');
    assert.deepEqual(r.catatan(), ['Sesi ini digantikan oleh Guru Dua. Absensi dan jurnal hanya dapat dilihat.']);
    assert.deepEqual(s.tulis, []);
  });

  it('isian tersimpan tampil hanya baca, begitu juga jurnalnya', async () => {
    const s = serverTiruan({ isi: penuh });
    s.jurnalRinci.u = jurnalTersimpan({ materi: 'Lama' });
    const jam = [1, 2].map((n) => jamKe(n, { absensi_sudah_diisi: true, jurnal_id: 'u' }));
    const r = await layar(s, terisi({ penggantian: diganti, jurnal_id: 'u', jurnal_sudah_diisi: true, jam }));
    assert.equal(r.a().digantikan, true);
    assert.ok(r.a().bacaSaja);
    r.a().pilih(r.a().murid[0], 'S');
    r.gambar();
    assert.equal(r.a().kotor, false);
    await r.jalankan(() => r.a().simpanPerubahan());
    await r.buka('Jurnal');
    assert.ok(r.j().bacaSaja);
    r.j().ubah({ materi: 'Baru' });
    r.gambar();
    await r.jalankan(() => r.j().simpan());
    assert.deepEqual(s.tulis, []);
  });

  it('keterangan dari daftar murid saja sudah cukup untuk menahan tulisan', async () => {
    const s = serverTiruan();
    const roster = s.api.roster;
    s.api.roster = async (jam) => {
      const isi = await roster(jam);
      return { ...isi, meta: { ...isi.meta, penggantian: { peran: 'DIGANTIKAN', kelompok_id: 'g', pihak_lain: PIHAK }, digantikan_oleh: PIHAK } };
    };
    const r = await layar(s);
    assert.ok(r.a().bacaSaja);
    assert.deepEqual(r.catatan(), ['Sesi ini digantikan oleh Guru Dua. Absensi dan jurnal hanya dapat dilihat.']);
    await r.jalankan(() => r.a().kirimPertama());
    assert.deepEqual(s.tulis, []);
  });

  it('keterangan dari daftar id absensi juga menahan tulisan', async () => {
    const s = serverTiruan({ isi: penuh });
    const idList = s.api.idList;
    s.api.idList = async (jam) => ({ ...await idList(jam), meta: { penggantian: { peran: 'DIGANTIKAN', kelompok_id: 'g', pihak_lain: PIHAK } } });
    const r = await layar(s, terisi());
    assert.ok(r.a().bacaSaja, 'tanpa jurnal, layar kembali ke absensi');
    assert.match(r.catatan().join(' '), /digantikan oleh Guru Dua/);
  });
});

describe('409 SESI_DIGANTIKAN saat menulis', () => {
  it('absensi pertama: pesan server, hanya baca, isian dibuang, jadwal dimuat ulang, tidak dikirim lagi', async () => {
    const s = serverTiruan();
    s.tolak['absensi-mapel/submit'] = tolakDigantikan;
    const r = await layar(s);
    semuaHadir(r);
    await r.jalankan(() => r.a().kirimPertama());
    assert.equal(r.a().hasil.pesan, 'Sesi ini sudah digantikan oleh guru lain');
    assert.ok(r.a().bacaSaja);
    assert.equal(r.a().kotor, false);
    assert.ok(r.muat.length >= 1);
    assert.match(r.catatan().join(' '), /sudah digantikan oleh guru lain/);
    await r.jalankan(() => r.a().kirimPertama());
    assert.equal(s.tulis.length, 0, 'ditolak klien tiruan sebelum tercatat');
  });

  it('ubah absensi tersimpan: hanya baca dan nilai tersimpan yang tampil', async () => {
    const s = serverTiruan({ isi: penuh });
    let kiriman = 0;
    s.tolak['absensi-mapel/update'] = () => { kiriman += 1; return tolakDigantikan(); };
    const r = await layar(s, terisi());
    await r.buka('Absensi murid');
    r.a().pilih(r.a().murid[0], 'S');
    r.gambar();
    await r.jalankan(() => r.a().simpanPerubahan());
    assert.equal(r.a().kotor, false);
    assert.ok(r.a().bacaSaja);
    await r.jalankan(() => r.a().simpanPerubahan());
    assert.equal(kiriman, 1);
  });

  it('jurnal: hanya baca untuk jurnal dan absensi, ketikan tetap tampil', async () => {
    const s = serverTiruan({ isi: penuh });
    let kiriman = 0;
    s.tolak['jurnal-harian/submit'] = () => { kiriman += 1; return tolakDigantikan(); };
    const r = await layar(s, terisi());
    await r.buka('Jurnal');
    r.j().ubah({ materi: 'Persamaan linear' });
    r.gambar();
    await r.jalankan(() => r.j().simpan());
    assert.equal(r.j().hasil.pesan, 'Sesi ini sudah digantikan oleh guru lain');
    assert.ok(r.j().bacaSaja);
    assert.equal(r.j().isi.materi, 'Persamaan linear');
    assert.ok(r.muat.length >= 1);
    await r.jalankan(() => r.j().simpan());
    assert.equal(kiriman, 1);
    await r.buka('Absensi murid');
    assert.ok(r.a().bacaSaja);
  });
});

describe('guru pengganti dan sesi biasa', () => {
  it('pengganti mengisi seperti biasa, dengan keterangan', async () => {
    const s = serverTiruan();
    const r = await layar(s, blok({ penggantian: pengganti }));
    assert.deepEqual(r.catatan(), ['Sesi penggantian: menggantikan Guru Satu.']);
    assert.equal(Boolean(r.a().bacaSaja), false);
    semuaHadir(r);
    await r.jalankan(() => r.a().kirimPertama());
    assert.equal(s.tulis.filter(([x]) => x === 'submit').length, 1);
  });

  it('tanpa penggantian tidak ada keterangan', async () => {
    const r = await layar(serverTiruan());
    assert.deepEqual(r.catatan(), []);
    assert.equal(r.a().digantikan, false);
  });

  it('dibuka dari riwayat jurnal: penggantian dari daftar murid ikut ke sesi', async () => {
    const s = serverTiruan({ isi: penuh });
    s.jurnalRinci.u1 = { ...jurnalTersimpan(), id: 'u1', jadwal_pelajaran_id: 'j1', tanggal: '2026-12-16', jam_mulai: '07:10:00', jam_selesai: '07:55:00' };
    const roster = s.api.roster;
    s.api.roster = async (jam) => {
      const isi = await roster(jam);
      return { ...isi, meta: { ...isi.meta, penggantian: { peran: 'DIGANTIKAN', kelompok_id: 'g', pihak_lain: PIHAK }, digantikan_oleh: PIHAK } };
    };
    globalThis.__klien = s.klien;
    let sesi;
    pasang(() => { sesi = m.halaman.default(); return null; }, {}, {
      state: { user: { userId: 7 } }, location: { pathname: '/x', search: '?jurnal=u1' },
      useQuery: () => ({ data: undefined }),
    });
    const r = pasang(sesi.type, sesi.props, { state: { user: { userId: 7 } }, location: { pathname: '/x', search: '?jurnal=u1' } });
    await r.tunggu();
    const b = cariNama(r.nilai(), 'LayarSesi').props.blok;
    assert.equal(b.penggantian.peran, 'DIGANTIKAN');
    assert.equal(b.penggantian.pihak_lain.nama, 'Guru Dua');
  });
});
