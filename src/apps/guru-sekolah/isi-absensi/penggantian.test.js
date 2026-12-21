// Isi absensi dan jurnal saat ada guru pengganti: guru yang digantikan hanya melihat, 409 SESI_DIGANTIKAN menjadikan
// layar hanya baca dan memuat ulang, dan guru pengganti mengisi seperti biasa. Semua nama karangan.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { blok, galat, jamKe, jurnalTersimpan, pasang, serverTiruan } from './ujiServer.js';
import { PESAN_BLOK_DIGANTIKAN } from './galatIsi.js';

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

/** Panel sungguhan digambar dengan keadaan dari layar. */
const panel = (komponen, props) => {
  globalThis.__uji = { state: { user: { userId: 7 } } };
  let pohon;
  const layar = renderDangkal(() => { pohon = komponen(props); return null; });
  layar.bongkar();
  const tombol = () => cariSemua(pohon, (e) => e.type === 'button');
  return {
    pohon,
    tombol: (teks) => tombol().filter((e) => teksPohon(e) === teks),
    isian: () => cariSemua(pohon, (e) => e.type === 'textarea' || (e.type === 'input' && e.props.type === 'text')),
    teks: () => cariSemua(pohon, (e) => e.type === 'div' || e.type === 'p').map(teksPohon).join(' '),
    semua: tombol,
  };
};

describe('layar hanya baca saat digantikan', () => {
  const jamJurnal = [1, 2].map((n) => jamKe(n, { absensi_sudah_diisi: true, jurnal_id: 'u' }));

  it('PUT jurnal 409: pesan server, hanya baca, absensi ikut dimuat ulang dan drafnya dibuang, tidak dikirim lagi', async () => {
    const s = serverTiruan({ isi: penuh });
    s.jurnalRinci.u = jurnalTersimpan({ materi: 'Lama' });
    let kiriman = 0;
    let dibaca = 0;
    const idList = s.api.idList;
    s.api.idList = async (jam) => { dibaca += 1; return idList(jam); };
    s.tolak['jurnal-harian/u'] = (badan) => { if (!badan) return undefined; kiriman += 1; return tolakDigantikan(); };
    const r = await layar(s, terisi({ jurnal_id: 'u', jurnal_sudah_diisi: true, jam: jamJurnal }));
    r.a().pilih(r.a().murid[0], 'S');
    r.gambar();
    assert.equal(r.a().kotor, true);
    const sebelum = dibaca;
    await r.buka('Jurnal');
    r.j().ubah({ materi: 'Baru' });
    r.gambar();
    await r.jalankan(() => r.j().simpan());
    assert.equal(r.j().hasil.pesan, 'Sesi ini sudah digantikan oleh guru lain');
    assert.ok(r.j().bacaSaja);
    assert.ok(dibaca > sebelum, 'daftar absensi dibaca ulang');
    await r.buka('Absensi murid');
    assert.equal(r.a().kotor, false);
    assert.ok(r.a().bacaSaja);
    await r.buka('Jurnal');
    await r.jalankan(() => r.j().simpan());
    assert.equal(kiriman, 1);
  });

  it('simpan perubahan absensi: daftar muat ulang menyebut digantikan, langsung hanya baca tanpa PUT', async () => {
    const s = serverTiruan({ isi: penuh });
    let diganti_ = false;
    const idList = s.api.idList;
    s.api.idList = async (jam) => ({
      ...await idList(jam), ...(diganti_ ? { meta: { penggantian: { peran: 'DIGANTIKAN', kelompok_id: 'g', pihak_lain: PIHAK } } } : {}),
    });
    const r = await layar(s, terisi());
    await r.buka('Absensi murid');
    r.a().pilih(r.a().murid[0], 'S');
    r.gambar();
    diganti_ = true;
    await r.jalankan(() => r.a().simpanPerubahan());
    assert.deepEqual(s.tulis, []);
    assert.ok(r.a().bacaSaja);
    assert.equal(r.a().kotor, false);
    assert.equal(r.a().hasil.pesan, 'Sesi ini sudah digantikan oleh guru lain, jadi tidak ada yang dikirim.');
    assert.match(r.catatan().join(' '), /digantikan oleh Guru Dua/);
    assert.ok(r.muat.length >= 1);
  });

  it('panel absensi: status dan catatan nonaktif, tanpa tombol simpan dan tanpa arahan ponsel', async () => {
    const s = serverTiruan({ isi: { j1: { a: { status: 2, catatan: 'x' }, b: 1 }, j2: {} } });
    const r = await layar(s, blok({ penggantian: diganti, absensi_sudah_diisi: true, jam: [jamKe(1, { absensi_sudah_diisi: true, bisa_diisi: false }), jamKe(2, { bisa_diisi: false })] }));
    const p = panel(m.absensi.default, { a: r.a() });
    const status = p.semua().filter((e) => ['H', 'I', 'S', 'TK'].includes(teksPohon(e)));
    assert.ok(status.length > 0 && status.every((e) => e.props.disabled));
    assert.ok(p.isian().every((e) => e.props.disabled));
    for (const teks of ['Simpan perubahan', 'Simpan absensi', 'Tandai semua hadir', 'Lengkapi jam ke 2']) assert.equal(p.tombol(teks).length, 0, teks);
    assert.doesNotMatch(p.teks(), /aplikasi ponsel/);
  });

  it('panel jurnal: isian nonaktif, tanpa Pakai isian ini dan tanpa arahan ponsel', async () => {
    const s = serverTiruan({ isi: penuh });
    let kiriman = 0;
    s.tolak['jurnal-harian/submit'] = () => { kiriman += 1; return tolakDigantikan(); };
    const r = await layar(s, terisi());
    await r.buka('Jurnal');
    r.j().ubah({ materi: 'Persamaan linear' });
    r.gambar();
    await r.jalankan(() => r.j().simpan());
    assert.equal(kiriman, 1);
    const dasar = panel(m.jurnal.default, { j: r.j(), edit: false });
    assert.ok(dasar.isian().length === 2 && dasar.isian().every((e) => e.props.disabled));
    assert.equal(dasar.tombol('Simpan jurnal').length, 0);
    // Jurnal jam ini ternyata sudah dibuat pengganti: ketikan menunggu di kotak terpisah.
    const tertunda = panel(m.jurnal.default, { j: { ...r.j(), tertunda: { materi: 'Persamaan linear' }, tertundaBoleh: false }, edit: true });
    assert.match(tertunda.teks(), /tidak dapat dikirim karena sesi hanya dapat dilihat/);
    assert.doesNotMatch(tertunda.teks(), /aplikasi ponsel/);
    assert.equal(tertunda.tombol('Pakai isian ini').length, 0);
    assert.equal(tertunda.tombol('Buang isian ini').length, 1);
  });
});

describe('blok berkeadaan tertutup', () => {
  const jamMati = (lain = {}) => [1, 2].map((n) => jamKe(n, { bisa_diisi: false, bisa_diisi_absensi: false, bisa_diisi_jurnal: false, ...lain }));
  const teksKosong = (r) => cariNama(r.nilai(), 'Kosong').props.pesan;

  it('digantikan seluruhnya: hanya disebut digantikan, tanpa kata tertutup atau lewat', async () => {
    const s = serverTiruan();
    const r = await layar(s, blok({ keadaan: 'tertutup', penggantian: diganti, jam: jamMati() }));
    assert.equal(teksKosong(r), 'Sesi ini digantikan guru lain.');
    assert.deepEqual(r.catatan(), ['Sesi ini digantikan oleh Guru Dua. Absensi dan jurnal hanya dapat dilihat.']);
    assert.deepEqual(s.tulis, []);
  });

  it('tanpa penggantian: keterangan tertutup seperti semula', async () => {
    const r = await layar(serverTiruan(), blok({ keadaan: 'tertutup', jam: jamMati() }));
    assert.equal(teksKosong(r), 'Batas pengisian sesi ini sudah lewat.');
    assert.match(r.catatan().join(' '), /sudah tertutup/);
  });
});

describe('jam satu blok dipegang lebih dari satu kelompok', () => {
  const kelompok = (id, nama) => ({ peran: 'DIGANTIKAN', kelompok_id: id, pihak_lain: { pegawai_id: 2, nama } });
  const banyak = { peran: 'DIGANTIKAN', kelompok_id: null, pihak_lain: null, jadwal_ids: ['j1', 'j2'] };
  const DUA = 'Sesi ini digantikan oleh Guru Dua pada jam ke 1; Guru Tiga pada jam ke 2. Absensi dan jurnal hanya dapat dilihat.';

  it('dari jadwal: kedua nama tampil, tidak ada tulisan', async () => {
    const s = serverTiruan();
    const jam = [kelompok('g1', 'Guru Dua'), kelompok('g2', 'Guru Tiga')].map((penggantian, i) => jamKe(i + 1, { penggantian, bisa_diisi: false }));
    const r = await layar(s, blok({ keadaan: 'tertutup', penggantian: banyak, jam }));
    assert.deepEqual(r.catatan(), [DUA]);
    assert.deepEqual(s.tulis, []);
  });

  it('jadwal bentuk lama, nama per jam dari daftar id: kedua nama tampil dan hanya baca', async () => {
    const s = serverTiruan({ isi: penuh });
    const idList = s.api.idList;
    s.api.idList = async (jam) => ({
      ...await idList(jam), meta: { penggantian: jam === 'j1' ? kelompok('g1', 'Guru Dua') : kelompok('g2', 'Guru Tiga') },
    });
    const r = await layar(s, terisi());
    await r.buka('Absensi murid');
    assert.ok(r.a().bacaSaja);
    assert.deepEqual(r.catatan(), [DUA]);
  });
});

describe('pilihan jurnal tidak diminta saat digantikan', () => {
  const jam = [1, 2].map((n) => jamKe(n, { absensi_sudah_diisi: true, jurnal_id: 'u' }));
  const tersimpan = (lain = {}) => terisi({ jurnal_id: 'u', jurnal_sudah_diisi: true, jam, ...lain });
  const bukaJurnal = async (b) => {
    const s = serverTiruan({ isi: penuh });
    s.jurnalRinci.u = jurnalTersimpan({ materi: 'Pecahan', catatan: 'Lancar', tp: [1], kegiatan: ['diskusi'] });
    let diminta = 0;
    s.api.pilihan = async () => { diminta += 1; return s.pilihanData; };
    const r = await layar(s, b);
    await r.buka('Jurnal');
    return { r, diminta: () => diminta };
  };

  it('digantikan: tanpa permintaan pilihan, isian tersimpan tetap lengkap', async () => {
    const { r, diminta } = await bukaJurnal(tersimpan({ penggantian: diganti }));
    assert.equal(diminta(), 0);
    // Tombol muat ulang juga tidak memintanya.
    r.j().pilihan.refetch();
    await r.tunggu();
    assert.equal(diminta(), 0);
    const p = panel(m.jurnal.default, { j: r.j(), edit: true });
    assert.deepEqual(p.isian().map((e) => e.props.value), ['Pecahan', 'Lancar']);
    assert.match(p.teks(), /Kegiatan tersimpan: Diskusi/);
    const tp = cariSemua(p.pohon, (e) => e.type === 'li').map(teksPohon).join(' ');
    assert.match(tp, /TP 1/);
    assert.doesNotMatch(tp, /tidak lagi ada/);
  });

  it('tanpa penggantian: pilihan diminta seperti biasa', async () => {
    const { r, diminta } = await bukaJurnal(tersimpan());
    assert.equal(diminta(), 1);
    assert.equal(r.j().bacaSaja, '');
    assert.equal(r.j().bolehPilihan, true);
  });
});

// PB6 temuan 2: 409 BLOK_BERUBAH yang berujung seluruh blok digantikan di konteks lain.
describe('409 BLOK_BERUBAH yang berujung digantikan seluruhnya', () => {
  const BERUBAH = (ids) => galat(409, {
    kode: 'BLOK_BERUBAH', jadwal_ids: ids, message: 'Susunan jam blok ini berubah sejak jadwal dimuat. Tidak ada yang disimpan; muat ulang jadwal.',
  });
  // Kedua jam digantikan: tidak ada jam sah tersisa, jadi sesudah jadwal dimuat ulang seluruh blok hanya baca (perilaku PB6).
  // Dahulu uji ini memakai jam 2 saja yang digantikan; sejak perbaikan B2 jam 1 yang sah dapat diisi, dan kasus itu diuji
  // di sebagianJam.test.js.
  const jamGanti = (n, lain = {}) => jamKe(n, { bisa_diisi: false, penggantian: { peran: 'DIGANTIKAN', kelompok_id: 'g2', pihak_lain: PIHAK }, ...lain });
  const seluruhnya = { peran: 'DIGANTIKAN', kelompok_id: 'g2', pihak_lain: PIHAK, jadwal_ids: ['j1', 'j2'] };
  const jamSeluruhnya = [jamGanti(1), jamGanti(2)];
  const sesudahGanti = (lain = {}) => blok({ keadaan: 'tertutup', penggantian: seluruhnya, jam: jamSeluruhnya, ...lain });

  it('absensi: isian belum tersimpan dibuang, hanya baca, pesan tanpa ajakan menyimpan lagi, tidak ada tulisan', async () => {
    const s = serverTiruan();
    s.tolak['absensi-mapel/submit'] = () => BERUBAH(['j1']);
    const r = await layar(s);
    semuaHadir(r);
    assert.equal(r.a().kotor, true);
    await r.jalankan(() => r.a().kirimPertama());
    assert.equal(r.muat.length, 1, 'jadwal dimuat ulang');
    // Jadwal baru tiba: sesi digantikan seluruhnya, jadi seluruh layar hanya baca.
    r.ganti({ blok: sesudahGanti() });
    await r.tunggu();
    assert.ok(r.a().bacaSaja);
    assert.equal(r.a().digantikan, true);
    assert.equal(r.a().kotor, false, 'pilihan yang belum tersimpan tidak tersorot lagi');
    assert.doesNotMatch(r.a().hasil.pesan, /simpan lagi|periksa jamnya/i);
    assert.match(r.a().hasil.pesan, /hanya dapat dilihat/);
    assert.doesNotMatch(r.a().hasil.pesan, /\bAnda\b|—/);
    assert.deepEqual(s.tulis, []);
    await r.jalankan(() => r.a().kirimPertama());
    assert.deepEqual(s.tulis, []);
  });

  it('absensi: urutan terbalik (jadwal berganti selagi POST berjalan, lalu 409 dilepas): draf terbuang, pesan hanya baca, satu muat ulang tambahan', async () => {
    const s = serverTiruan();
    let lepas;
    s.saat['absensi-mapel/submit'] = () => new Promise((selesai) => { lepas = selesai; });
    s.tolak['absensi-mapel/submit'] = () => BERUBAH(['j1']);
    let roster = 0;
    const asli = s.api.roster;
    s.api.roster = (...a) => { roster += 1; return asli(...a); };
    const r = await layar(s);
    semuaHadir(r);
    assert.equal(r.a().kotor, true);
    const kirim = r.a().kirimPertama();
    await new Promise((x) => setTimeout(x, 0));
    assert.equal(typeof lepas, 'function', 'POST tertahan di server tiruan');
    const sebelum = roster;
    // Jadwal dimuat ulang oleh jalur lain dan sesi kini digantikan seluruhnya, sebelum penolakan tiba.
    r.ganti({ blok: sesudahGanti() });
    r.gambar();
    await r.tunggu();
    lepas();
    await kirim;
    await r.tunggu();
    assert.equal(r.a().hasil.pesan, PESAN_BLOK_DIGANTIKAN.absensi);
    assert.equal(r.a().kotor, false);
    assert.ok(r.a().bacaSaja);
    assert.deepEqual(s.tulis, [], 'POST ditolak server, tidak ada yang tersimpan');
    //     // Pasti dua: satu dari efek (jadwal berganti selagi POST berjalan) dan satu dari penanganan 409; efek tidak mengulang.
    assert.equal(roster - sebelum, 2, `muat ulang roster: ${roster - sebelum}`);
  });

  it('absensi tanpa penggantian: draf dipertahankan, pesan tetap mengajak memeriksa jam, kirim ulang berhasil', async () => {
    const s = serverTiruan();
    s.blokIds = ['j1', 'j2', 'j3'];
    s.tolak['absensi-mapel/submit'] = (b) => (b.jadwal_ids?.length === 3 ? null : BERUBAH(['j1', 'j2', 'j3']));
    const r = await layar(s);
    semuaHadir(r);
    await r.jalankan(() => r.a().kirimPertama());
    assert.match(r.a().hasil.pesan, /periksa jamnya lalu simpan lagi/);
    r.ganti({ blok: blok({ id: 'j1', jadwal_ids: ['j1', 'j2', 'j3'] }) });
    await r.tunggu();
    assert.equal(r.a().kotor, true);
    assert.match(r.a().hasil.pesan, /periksa jamnya lalu simpan lagi/);
    assert.equal(r.a().bacaSaja, '');
    await r.jalankan(() => r.a().kirimPertama());
    assert.equal(s.tulis.filter(([x]) => x === 'submit').length, 1);
  });

  it('jurnal: ketikan tetap tampil terkunci, tidak dikirim, pesan tanpa ajakan menyimpan lagi', async () => {
    const s = serverTiruan({ isi: penuh });
    s.tolak['jurnal-harian/submit'] = () => BERUBAH(['j1']);
    const r = await layar(s, terisi());
    r.j().ubah({ materi: 'Ketikan baru', catatan: 'Catatan baru' });
    r.gambar();
    await r.jalankan(() => r.j().simpan());
    assert.equal(r.muat.length, 1);
    assert.match(r.j().hasil.pesan, /periksa jamnya lalu simpan lagi/);
    r.ganti({ blok: terisi({ keadaan: 'tertutup', penggantian: seluruhnya, jam: [jamGanti(1, { absensi_sudah_diisi: true }), jamGanti(2, { absensi_sudah_diisi: true })] }) });
    await r.tunggu();
    assert.ok(r.j().bacaSaja);
    assert.equal(r.j().isi.materi, 'Ketikan baru', 'ketikan tidak hilang');
    assert.equal(r.j().isi.catatan, 'Catatan baru');
    assert.doesNotMatch(r.j().hasil.pesan, /simpan lagi|periksa jamnya/i);
    assert.match(r.j().hasil.pesan, /tidak dapat dikirim/);
    assert.deepEqual(s.tulis, []);
    await r.jalankan(() => r.j().simpan());
    assert.deepEqual(s.tulis, []);
  });

  // Blok tanpa rincian jam, seperti jadwal yang belum membawa jam[].
  const polos = (lain = {}) => blok({ absensi_sudah_diisi: true, ...lain });

  it('jurnal tanpa penggantian: ketikan dan ajakan memeriksa jam tetap, kirim ulang berhasil', async () => {
    const s = serverTiruan({ isi: penuh });
    s.tolak['jurnal-harian/submit'] = (b) => (b.jadwal_ids.length === 3 ? null : BERUBAH(['j1', 'j2', 'j3']));
    const r = await layar(s, polos());
    r.j().ubah({ materi: 'Baru' });
    r.gambar();
    await r.jalankan(() => r.j().simpan());
    r.ganti({ blok: polos({ jadwal_ids: ['j1', 'j2', 'j3'] }) });
    await r.tunggu();
    assert.match(r.j().hasil.pesan, /periksa jamnya lalu simpan lagi/);
    assert.equal(r.j().isi.materi, 'Baru');
    assert.equal(r.j().bacaSaja, '');
    await r.jalankan(() => r.j().simpan());
    assert.equal(s.tulis.filter(([x]) => x === 'kirimJurnal').length, 1);
  });
});
