// Temuan tinjauan independen atas b5f1e0cc (HARUS 1 sampai 5, SEDANG 1 sampai 5, RINGAN 1 dan 2), diuji lewat hook,
// halaman, dan kartu dengan server tiruan. Aturan: lebih baik menolak dengan keterangan daripada menulis yang belum
// pasti; tidak ada tulisan yang menimpa atau menghapus yang tidak disentuh guru.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { blok, galat, jamKe, jurnalTersimpan, pasang, serverTiruan } from './ujiServer.js';

let m;
before(async () => {
  m = await muatModulUji({
    absensi: 'src/apps/guru-sekolah/isi-absensi/useAbsensiSesi.js',
    jurnal: 'src/apps/guru-sekolah/isi-absensi/useJurnalSesi.js',
    halaman: 'src/views/apps/guru-sekolah/IsiAbsensiPage.jsx',
    kartu: 'src/apps/guru-sekolah/dasbor/jadwalDasbor.js',
  });
});

const absensi = async (server, lain = {}, props = {}) => {
  const kabar = [];
  const r = pasang(m.absensi.default, {
    api: server.api, userId: 7, blok: blok(lain), tanggal: '2026-12-16', modeAwal: 'masuk', onTersimpan: (...a) => kabar.push(a), ...props,
  });
  await r.tunggu();
  return { ...r, a: r.nilai, kabar };
};
const murid = (r, id) => r.a().murid.find((x) => x.id === id);
const pilih = (r, id, label) => { r.a().pilih(murid(r, id), label); r.gambar(); };
const semuaHadir = (r) => { r.a().semuaHadir(false); r.gambar(); };
const jalankan = async (r, fn) => { await fn(); await r.tunggu(); };
const kirim = (server, jenis) => server.tulis.filter(([j]) => j === jenis).map(([, b]) => b);

const tersimpan = (lain = {}) => ({ absensi_sudah_diisi: true, ...lain });
const ISI_HADIR = { j1: { a: 1, b: 1 }, j2: { a: 1, b: 1 } };

describe('HARUS 1: dibandingkan dengan server sebelum setiap simpan ubah', () => {
  it('koreksi di tempat lain sesudah layar dibuka tidak ditimpa; diminta konfirmasi, lalu dikirim dengan nilai sebelumnya', async () => {
    const s = serverTiruan({ isi: ISI_HADIR });
    const r = await absensi(s, tersimpan(), { modeAwal: 'ubah' });
    s.baris.j1.a.status = 3;
    s.baris.j2.a.status = 3;
    pilih(r, 'a', 'I');
    await jalankan(r, () => r.a().simpanPerubahan());
    assert.equal(kirim(s, 'update').length, 0);
    assert.deepEqual(r.a().selisih.map((x) => [x.nama, x.jam.map((j) => `${j.ke}:${j.dulu}>${j.kini}`)]), [['Murid A', ['1:Hadir>Sakit', '2:Hadir>Sakit']]]);
    await jalankan(r, () => r.a().simpanPerubahan());
    assert.deepEqual(kirim(s, 'update'), [{
      entries: [{ absensi_mapel_id: 'j1:a', status_kehadiran_id: 2 }, { absensi_mapel_id: 'j2:a', status_kehadiran_id: 2 }],
      sebelumnya: [{ siswa_id: 'a', status_kehadiran_id: 3 }],
    }]);
  });

  it('409 ABSENSI_BERBEDA: tidak diulang otomatis, daftar dimuat ulang, guru ditanya', async () => {
    const s = serverTiruan({ isi: ISI_HADIR });
    const r = await absensi(s, tersimpan(), { modeAwal: 'ubah' });
    s.tolak.update = () => { s.baris.j1.a.status = 3; return galat(409, { kode: 'ABSENSI_BERBEDA', message: 'Nilai tersimpan sudah berubah.' }); };
    pilih(r, 'a', 'I');
    await jalankan(r, () => r.a().simpanPerubahan());
    assert.equal(kirim(s, 'update').length, 1);
    assert.equal(r.a().selisih.length, 1);
    assert.equal(r.a().kotor, true);
  });

  it('nilai sebelumnya yang berbeda antar jam dikirim per jam', async () => {
    const s = serverTiruan({ isi: { j1: { a: 1, b: 1 }, j2: { a: 3, b: 1 } } });
    const r = await absensi(s, tersimpan(), { modeAwal: 'ubah' });
    pilih(r, 'a', 'I');
    await jalankan(r, () => r.a().simpanPerubahan());
    assert.deepEqual(kirim(s, 'update').map((x) => x.sebelumnya), [
      [{ siswa_id: 'a', status_kehadiran_id: 1 }], [{ siswa_id: 'a', status_kehadiran_id: 3 }],
    ]);
  });

  it('catatan yang tidak diubah guru tidak menimpa catatan jam lain', async () => {
    const s = serverTiruan({ isi: { j1: { a: { status: 1, catatan: 'x' } }, j2: { a: { status: 1, catatan: 'y' } } }, murid: ['a'] });
    const r = await absensi(s, tersimpan(), { modeAwal: 'ubah' });
    r.a().tulisCatatan(murid(r, 'a'), 'xz');
    r.gambar();
    r.a().tulisCatatan(murid(r, 'a'), 'x');
    r.gambar();
    assert.equal(r.a().kotor, false);
  });

  it('jurnal berubah di tempat lain: tidak dikirim sebelum dikonfirmasi', async () => {
    const s = serverTiruan();
    s.jurnalRinci.u = jurnalTersimpan({ materi: 'Lama' });
    const r = pasang(m.jurnal.default, {
      api: s.api, userId: 7, blok: blok(), tanggal: '2026-12-16', jurnalId: 'u', jamBaru: [], aktif: true, onTersimpan: () => {}, onSudahAda: () => {},
    });
    await r.tunggu();
    r.nilai().ubah({ materi: 'Milik web' });
    r.gambar();
    s.jurnalRinci.u = jurnalTersimpan({ materi: 'Milik ponsel' });
    await jalankan(r, () => r.nilai().simpan());
    assert.equal(kirim(s, 'ubahJurnal').length, 0);
    assert.deepEqual(r.nilai().selisih, ['materi']);
    await jalankan(r, () => r.nilai().simpan());
    assert.deepEqual(kirim(s, 'ubahJurnal'), [{ id: 'u', materi: 'Milik web' }]);
  });
});

describe('HARUS 2: pemulihan 409 jurnal tidak menghapus yang tidak disentuh', () => {
  it('draf baru tidak menutupi jurnal tersimpan; hanya bidang yang diketik yang dipakai, dan hanya atas keputusan guru', async () => {
    const s = serverTiruan();
    s.tolak.kirimJurnal = () => galat(409, { message: 'Jurnal untuk sesi ini sudah diisi' });
    let ada = 0;
    const r = pasang(m.jurnal.default, {
      api: s.api, userId: 7, blok: blok(), tanggal: '2026-12-16', jurnalId: null, jamBaru: ['j1', 'j2'], aktif: true,
      onTersimpan: () => {}, onSudahAda: () => { ada += 1; },
    });
    await r.tunggu();
    r.nilai().ubah({ materi: 'Materi web' });
    r.gambar();
    await jalankan(r, () => r.nilai().simpan());
    assert.equal(ada > 0, true);
    s.jurnalRinci.u = jurnalTersimpan({ materi: 'Materi ponsel', catatan: 'catatan ponsel', tp: [1, 2] });
    r.ganti({ jurnalId: 'u', jamBaru: [] });
    await r.tunggu();
    assert.deepEqual([r.nilai().isi.materi, r.nilai().isi.catatan, r.nilai().isi.tp], ['Materi ponsel', 'catatan ponsel', [1, 2]]);
    assert.deepEqual(r.nilai().tertunda, { materi: 'Materi web' });
    assert.equal(r.nilai().kotor, true);
    await jalankan(r, () => r.nilai().simpan());
    assert.equal(kirim(s, 'ubahJurnal').length, 0);
    r.nilai().pakaiTertunda();
    r.gambar();
    await jalankan(r, () => r.nilai().simpan());
    assert.deepEqual(kirim(s, 'ubahJurnal'), [{ id: 'u', materi: 'Materi web' }]);
  });
});

describe('HARUS 2: sasaran berganti di tengah jalan', () => {
  const siapkan = async (detail) => {
    const s = serverTiruan();
    const r = pasang(m.jurnal.default, {
      api: s.api, userId: 7, blok: blok(), tanggal: '2026-12-16', jurnalId: null, jamBaru: ['j2'], aktif: true,
      onTersimpan: () => {}, onSudahAda: () => {},
    });
    await r.tunggu();
    r.nilai().ubah({ materi: 'Materi web' });
    r.gambar();
    s.jurnalRinci.u = { ...jurnalTersimpan({ materi: 'Milik ponsel' }), ...detail };
    r.ganti({ jurnalId: 'u', jamBaru: [] });
    await r.tunggu();
    return { s, r };
  };

  it('draf jurnal baru tidak menempel ke jurnal yang ternyata sudah ada', async () => {
    const { s, r } = await siapkan({ jadwal_pelajaran_id: 'j2' });
    assert.equal(r.nilai().isi.materi, 'Milik ponsel');
    assert.equal(r.nilai().tertundaBoleh, true);
    await jalankan(r, () => r.nilai().simpan());
    assert.equal(s.tulis.length, 0);
  });

  it('jurnal jam lain pada blok yang sama tidak bisa ditimpa isian itu', async () => {
    const { r } = await siapkan({ jadwal_pelajaran_id: 'j1' });
    assert.equal(r.nilai().tertundaBoleh, false);
    r.nilai().pakaiTertunda();
    r.gambar();
    assert.equal(r.nilai().isi.materi, 'Milik ponsel');
    assert.equal(r.nilai().kotor, true);
  });
});

const separuh = blok({ absensi_sudah_diisi: true, jam: [jamKe(1, { absensi_sudah_diisi: true }), jamKe(2)] });
const labelKartu = (b) => m.kartu.susunJadwal({ data: [b], meta: { tanggal: '2026-12-16' } }, '2026-12-16').baris[0].aksi;

describe('HARUS 3: keadaan dan sasaran per jam', () => {
  it('kartu menawarkan melengkapi jam yang kosong dan masih bisa diisi', () => {
    assert.equal(labelKartu(separuh), 'Lengkapi absensi');
    assert.equal(labelKartu(blok({ keadaan: 'selesai', absensi_sudah_diisi: true, jurnal_sudah_diisi: true, jam: [
      jamKe(1, { absensi_sudah_diisi: true, jurnal_id: 'u1' }), jamKe(2, { absensi_sudah_diisi: true }),
    ] })), 'Lengkapi jurnal');
  });

  it('hanya jam yang kosong yang dikirim, per jam', async () => {
    const s = serverTiruan({ isi: { j1: { a: 3, b: 1 } } });
    const r = await absensi(s, separuh);
    semuaHadir(r);
    await jalankan(r, () => r.a().kirimPertama());
    assert.deepEqual(kirim(s, 'submit').map((x) => [x.jadwal_pelajaran_id, x.apply_block, x.entries.length]), [['j2', false, 2]]);
    assert.equal(s.baris.j1.a.status, 3);
  });

  it('server tanpa keadaan per jam: blok yang mungkin ditolak tidak dikirim', async () => {
    const lama = blok({ keadaan: 'terlewat_boleh_dilengkapi', jurnal_sudah_diisi: true, jurnal_id: 'u1' });
    const s = serverTiruan();
    const r = await absensi(s, lama);
    assert.equal(r.a().tertutupKarena !== '', true);
    semuaHadir(r);
    await jalankan(r, () => r.a().kirimPertama());
    assert.equal(s.tulis.length, 0);
  });
});

describe('HARUS 3: sasaran jurnal', () => {
  let aturan;
  before(async () => { aturan = await import('./aturanJam.js'); });
  const dasar = { jamIds: ['j1', 'j2'], baru: {}, sasaran: { jadwal_pelajaran_id: 'j1', apply_block: true } };
  const jam = (n, lain) => aturan.jamBlok({ jam: [jamKe(n, lain)] })[0];

  it('jurnal dibuka per jam; jam tanpa jurnal dikirim satu jam; yang tertutup disebut', () => {
    const r = aturan.sasaranJurnalSesi({ ...dasar, blok: blok(), jam: [jam(1, { jurnal_id: 'u1' }), jam(2), jam(3, { bisa_diisi: false })] });
    assert.deepEqual(r.daftar.map((t) => [t.ke, t.jurnalId, t.jam]), [[1, 'u1', ['j1']], [2, null, ['j2']]]);
    assert.deepEqual(r.tertutup, [3]);
  });

  it('server lama sesudah jam selesai: hanya jam yang berisi absensi, bukan seluruh blok', () => {
    const r = aturan.sasaranJurnalSesi({ ...dasar, blok: blok({ keadaan: 'terlewat_boleh_dilengkapi' }), jam: null, terisi: ['j1'] });
    assert.deepEqual(r.daftar.map((t) => t.jam), [['j1']]);
    assert.match(r.catatan, /jam ke 1/);
    const belum = aturan.sasaranJurnalSesi({ ...dasar, blok: blok({ keadaan: 'terlewat_boleh_dilengkapi' }), jam: null, terisi: null });
    assert.deepEqual(belum.daftar, []);
  });

  it('server lama dengan jurnal: diberi keterangan bahwa jam lain belum diperiksa', () => {
    const r = aturan.sasaranJurnalSesi({ ...dasar, blok: blok({ jurnal_id: 'u1' }), jam: null });
    assert.match(r.catatan, /aplikasi ponsel/);
  });
});

describe('HARUS 4: simpan sisanya memeriksa ulang daftar', () => {
  const siapkan = async () => {
    const s = serverTiruan({ murid: ['a', 'b', 'c'] });
    s.tolak.submit = (x) => {
      if (!x.apply_block) return null;
      s.baris.j1.a = { status: 2, catatan: null };
      return galat(409, { kode: 'ABSENSI_SUDAH_BERBEDA', message: 'Sudah diisi.', konflik: [{ jadwal_pelajaran_id: 'j1', siswa_id: 'a', sebab: 'terisi' }] });
    };
    const r = await absensi(s);
    semuaHadir(r);
    await jalankan(r, () => r.a().kirimPertama());
    s.tulis.length = 0;
    return { s, r };
  };

  it('murid yang dilepas pilihannya: tidak ada yang dikirim sebelum lengkap', async () => {
    const { s, r } = await siapkan();
    pilih(r, 'c', 'H');
    await jalankan(r, () => r.a().simpanSisanya());
    assert.equal(s.tulis.length, 0);
    assert.match(r.a().hasil.pesan, /belum dipilih.*Murid C/);
  });

  it('murid yang baru muncul di daftar ikut diperiksa', async () => {
    const { s, r } = await siapkan();
    s.murid.push('d');
    await jalankan(r, () => r.a().simpanSisanya());
    assert.equal(s.tulis.length, 0);
    assert.match(r.a().hasil.pesan, /Murid D/);
    assert.equal(Boolean(murid(r, 'd')), true);
  });

  it('daftar tidak bisa dimuat ulang: tidak mengirim', async () => {
    const { s, r } = await siapkan();
    s.tolak.idList = () => galat(500);
    await jalankan(r, () => r.a().simpanSisanya());
    assert.equal(s.tulis.length, 0);
  });

  it('pengecualian tanpa baris di jam itu dibatalkan: murid itu ikut dikirim', async () => {
    const { s, r } = await siapkan();
    delete s.baris.j1.a;
    s.tolak.submit = null;
    s.tolak = {};
    await jalankan(r, () => r.a().simpanSisanya());
    assert.deepEqual(kirim(s, 'submit').map((x) => [x.jadwal_pelajaran_id, x.entries.map((e) => e.siswa_id).join()]), [['j1', 'a,b,c'], ['j2', 'a,b,c']]);
  });
});

const konflik = (s, rute = 'submit') => {
  s.tolak[rute] = (x) => {
    if (!x.apply_block) return null;
    s.baris.j1.a = { status: 2, catatan: null };
    return galat(409, { kode: 'ABSENSI_SUDAH_BERBEDA', message: 'Sudah diisi.', konflik: [{ jadwal_pelajaran_id: 'j1', siswa_id: 'a', sebab: 'terisi' }] });
  };
};

describe('SEDANG 1: jam yang sudah diterima tidak dikirim ulang', () => {
  it('429 pada jam kedua: ulangan hanya jam kedua', async () => {
    const s = serverTiruan();
    konflik(s);
    const r = await absensi(s);
    semuaHadir(r);
    await jalankan(r, () => r.a().kirimPertama());
    s.tulis.length = 0;
    s.tolak.submit = (x) => (x.jadwal_pelajaran_id === 'j2' ? galat(429, { message: 'Sibuk' }) : null);
    await jalankan(r, () => r.a().simpanSisanya());
    assert.deepEqual(kirim(s, 'submit').map((x) => x.jadwal_pelajaran_id), ['j1', 'j2']);
    assert.match(r.a().hasil.pesan, /Jam ke 1 sudah tersimpan/);
    s.tulis.length = 0;
    s.tolak = {};
    await jalankan(r, () => r.a().simpanSisanya());
    assert.deepEqual(kirim(s, 'submit').map((x) => x.jadwal_pelajaran_id), ['j2']);
  });

  it('jam yang ditolak bukan KBM disebut, tidak dinyatakan tersimpan', async () => {
    const s = serverTiruan();
    konflik(s);
    const r = await absensi(s);
    semuaHadir(r);
    await jalankan(r, () => r.a().kirimPertama());
    s.tolak.submit = (x) => (x.jadwal_pelajaran_id === 'j2' ? galat(409, { kode: 'JAM_BUKAN_KBM', message: 'Jam ini bukan jam KBM.' }) : null);
    await jalankan(r, () => r.a().simpanSisanya());
    assert.match(r.a().hasil.pesan, /Jam ke 2 tidak disimpan.*bukan jam KBM/);
  });
});

describe('SEDANG 2: Hadir ditulis dengan id Hadir', () => {
  const status = [
    { id: 1, nama_status: 'Terlambat', is_global: true }, { id: 5, nama_status: 'Hadir', is_global: true },
    { id: 2, nama_status: 'Izin', is_global: true }, { id: 3, nama_status: 'Sakit', is_global: true }, { id: 9, nama_status: 'Tanpa Keterangan', is_global: true },
  ];

  it('baris Terlambat tampil H, dan ketukan H menggantinya dengan Hadir', async () => {
    const s = serverTiruan({ murid: ['a'], isi: { j1: { a: 1 }, j2: { a: 1 } }, status });
    const r = await absensi(s, tersimpan(), { modeAwal: 'ubah' });
    assert.equal(r.a().peta.id.H, 5);
    assert.equal(r.a().kotor, false);
    pilih(r, 'a', 'H');
    await jalankan(r, () => r.a().simpanPerubahan());
    assert.deepEqual(kirim(s, 'update')[0].entries.map((e) => e.status_kehadiran_id), [5, 5]);
  });
});

const halaman = (keadaan) => {
  globalThis.__uji = {
    location: { pathname: '/dashboard/guru-sekolah/isi-absensi', search: '?sesi=j1' },
    state: { user: { userId: 7, timezone: 'Asia/Jakarta' } },
    useQuery: () => ({ refetch: () => {}, ...keadaan.jadwal }),
  };
  let pohon;
  const layar = renderDangkal(() => { pohon = m.halaman.default({}); return pohon; });
  return { pohon: () => pohon, gambar: () => layar.render() };
};
const segar = (b, tanggal = '2026-12-16') => ({ isFetchedAfterMount: true, isSuccess: true, data: { data: [b], meta: { tanggal } } });

describe('HARUS 5 dan SEDANG 3: halaman', () => {
  it('tanggal server berganti: draf tetap, tidak tersambung ke data hari baru, dan tidak bisa dikirim', () => {
    const keadaan = { jadwal: segar(blok()) };
    const h = halaman(keadaan);
    assert.equal(h.pohon().type.name, 'LayarSesi');
    const kunciLama = h.pohon().key;
    keadaan.jadwal = segar(blok({ jurnal_id: 'u-baru', jurnal_sudah_diisi: true }), '2026-12-23');
    h.gambar();
    assert.equal(h.pohon().props.blok.jurnal_id, null);
    assert.equal(h.pohon().props.tanggal, '2026-12-16');
    assert.equal(h.pohon().key, kunciLama);
    assert.match(h.pohon().props.kunci, /Tanggal sudah berganti/);
  });

  it('kirim ditolak bila hari sudah berganti sejak sesi dibuka', async () => {
    const s = serverTiruan();
    const r = await absensi(s, {}, { alasanKunci: () => 'Tanggal sudah berganti.' });
    semuaHadir(r);
    await jalankan(r, () => r.a().kirimPertama());
    assert.equal(s.tulis.length, 0);
    assert.match(r.a().hasil.pesan, /Tanggal sudah berganti/);
  });

  it('cache dengan pengambilan ulang yang gagal tidak membuka formulir', () => {
    const h = halaman({ jadwal: { ...segar(blok()), isSuccess: false, isError: true, error: galat(500) } });
    assert.notEqual(h.pohon().type.name, 'LayarSesi');
  });

  it('akses dicabut sesudah sesi dibuka: tulisan dikunci', () => {
    const keadaan = { jadwal: segar(blok()) };
    const h = halaman(keadaan);
    keadaan.jadwal = { isFetchedAfterMount: true, isSuccess: true, data: null };
    h.gambar();
    assert.match(h.pohon().props.kunci, /akses/);
  });

  it('Lihat isian (guru izin atau sesi tertutup) hanya baca', async () => {
    for (const lain of [{ izin_guru: true, keadaan: 'selesai' }, { keadaan: 'tertutup' }]) {
      const s = serverTiruan({ isi: ISI_HADIR });
      const r = await absensi(s, tersimpan(lain), { modeAwal: 'ubah' });
      pilih(r, 'a', 'I');
      await jalankan(r, () => r.a().simpanPerubahan());
      assert.equal(s.tulis.length, 0);
      assert.equal(r.a().bacaSaja !== '', true);
    }
  });
});

describe('SEDANG 5: kegiatan terakhir tidak bisa dikosongkan diam-diam', () => {
  it('menolak dengan keterangan, tidak mengirim sebagian', async () => {
    const s = serverTiruan();
    s.jurnalRinci.u = jurnalTersimpan({ kegiatan: ['diskusi'] });
    const r = pasang(m.jurnal.default, {
      api: s.api, userId: 7, blok: blok(), tanggal: '2026-12-16', jurnalId: 'u', jamBaru: [], aktif: true, onTersimpan: () => {}, onSudahAda: () => {},
    });
    await r.tunggu();
    r.nilai().alihKegiatan('diskusi');
    r.gambar();
    r.nilai().ubah({ catatan: 'c' });
    r.gambar();
    await jalankan(r, () => r.nilai().simpan());
    assert.equal(kirim(s, 'ubahJurnal').length, 0);
    assert.match(r.nilai().hasil.pesan, /Kegiatan.*tidak dapat dikosongkan/);
  });
});

describe('RINGAN', () => {
  it('1: daftar berbeda menyebut nilai tiap jam', async () => {
    const s = serverTiruan({ murid: ['a'] });
    s.tolak.submit = () => {
      s.baris.j1.a = { status: 2, catatan: null };
      s.baris.j2.a = { status: 3, catatan: 'surat' };
      return galat(409, { kode: 'ABSENSI_SUDAH_BERBEDA', message: 'Sudah diisi.', konflik: ['j1', 'j2'].map((j) => ({ jadwal_pelajaran_id: j, siswa_id: 'a', sebab: 'terisi' })) });
    };
    const r = await absensi(s);
    semuaHadir(r);
    await jalankan(r, () => r.a().kirimPertama());
    assert.deepEqual(r.a().beda[0].jam, [{ ke: 1, nilai: 'Izin' }, { ke: 2, nilai: 'Sakit, catatan: surat' }]);
  });

  it('2: baris ditolak dan gagal muat ulang tidak dinyatakan berhasil penuh', async () => {
    const s = serverTiruan({ isi: ISI_HADIR });
    const r = await absensi(s, tersimpan(), { modeAwal: 'ubah' });
    const asli = s.api.update;
    s.api.update = async (...x) => { await asli(...x); return { summary: { updated: 1, locked: 0, invalid: 1 }, results: [{ id: 'j2:a', status: 'invalid' }] }; };
    pilih(r, 'a', 'I');
    await jalankan(r, () => r.a().simpanPerubahan());
    assert.match(r.a().hasil.pesan, /1 isian ditolak/);
    assert.notEqual(r.a().hasil.jenis, 'berhasil');

    let kali = 0;
    s.api.update = asli;
    s.tolak.idList = () => { kali += 1; return kali > 2 ? galat(500) : null; };
    pilih(r, 'b', 'S');
    await jalankan(r, () => r.a().simpanPerubahan());
    assert.match(r.a().hasil.pesan, /belum bisa dimuat ulang/);
  });
});

describe('teks', () => {
  it('tidak ada kata Anda atau em dash pada pesan kunci', () => {
    const h = halaman({ jadwal: segar(blok()) });
    assert.doesNotMatch(teksPohon(cariSemua(h.pohon(), () => true)), /Anda|—/);
  });
});
