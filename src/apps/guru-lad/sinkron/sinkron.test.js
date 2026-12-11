// Aturan sinkron dari Abseninaja (operasional.MD 28.5) dengan QueryClient sungguhan: kapan dipanggil, kapan daftar dimuat
// ulang, apa yang bukan galat, dan bahwa jawaban akun sebelumnya tidak menyentuh akun berikutnya.
import test from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import {
  keluarkanDariMenunggu, kunciSinkron, opsiSinkron, perluMuatUlang, perluSinkron, pesanKosongKelas, ringkasHasil, detikTunggu, tampilkanSinkron,
  PESAN_KOSONG_BAWAAN,
} from './sinkron.js';

const SEKOLAH = { buat_kelas: false, kelola_murid: false };
const MANDIRI = { buat_kelas: true, kelola_murid: true };

const PENUH = {
  terhubung: true, alasan: null, dilewati: false, selesai: true, kelas: { dibuat: 1, diperbarui: 0, lepas: 0 },
  murid: { ditambah: 2, keluar: 0, kembali: 0 }, gagal: [], menunggu_konfirmasi: [], peringatan: [],
};
const DILEWATI = { terhubung: true, alasan: null, dilewati: true, disinkron_pada: '2027-01-04T07:15:00+07:00', peringatan: [] };

const galatServer = (status, data = {}, headers = {}) => Object.assign(new Error('x'), {
  isAxiosError: true, response: { status, data, headers },
});

test('sinkron hanya bila server menyatakan mampu dan akun tidak dinyatakan boleh membuat kelas', () => {
  assert.equal(perluSinkron({ kemampuan: ['sinkron'], izin: SEKOLAH }), true);
  assert.equal(perluSinkron({ kemampuan: ['sinkron'], izin: MANDIRI }), false);
  assert.equal(perluSinkron({ kemampuan: [], izin: SEKOLAH }), false);
  assert.equal(perluSinkron({ kemampuan: undefined, izin: undefined }), false, 'backend lama');
  assert.equal(perluSinkron({ kemampuan: ['kehadiran', 'baru'], izin: SEKOLAH }), false);
});

test('peran tidak ikut menentukan: tanpa izin tetap dipanggil, juga pada peran guru mandiri', () => {
  for (const role of ['pegawai', 'guru mandiri', undefined]) {
    assert.equal(perluSinkron({ kemampuan: ['sinkron', 'kehadiran'], izin: undefined, role }), true, String(role));
    assert.equal(perluSinkron({ kemampuan: ['sinkron'], izin: SEKOLAH, role }), true, String(role));
    assert.equal(perluSinkron({ kemampuan: ['sinkron'], izin: MANDIRI, role }), false, String(role));
  }
});

const SEKOLAH_MANDIRI = {
  terhubung: false, alasan: 'SEKOLAH_MANDIRI', dilewati: false, disinkron_pada: null, peringatan: [],
};

test('tanpa izin, sinkron baru terlihat sesudah jawabannya bukan sekolah mandiri', () => {
  const terlihat = (hasil, pernahGagal = false, izin = undefined) => tampilkanSinkron({ izin, hasil, pernahGagal });
  assert.equal(terlihat(undefined), false, 'jawaban belum ada');
  assert.equal(terlihat(null), false, 'rutenya tidak ada');
  assert.equal(terlihat(SEKOLAH_MANDIRI), false);
  assert.equal(terlihat(SEKOLAH_MANDIRI, true), false);
  assert.equal(terlihat(PENUH), true);
  assert.equal(terlihat(DILEWATI), true);
  assert.equal(terlihat({ terhubung: false, alasan: 'TANPA_SEMESTER_AKTIF' }), true);
  assert.equal(terlihat({ berjalan: true }), true);
  assert.equal(terlihat(undefined, true), true, 'gagal: guru perlu tahu dan dapat mencoba lagi');
});

test('akun sekolah yang dinyatakan server: sinkron selalu terlihat', () => {
  for (const hasil of [undefined, null, PENUH, SEKOLAH_MANDIRI]) {
    assert.equal(tampilkanSinkron({ izin: SEKOLAH, hasil, pernahGagal: false }), true);
  }
});

test('jawaban sekolah mandiri: daftar tidak dimuat ulang dan tidak dipanggil lagi selama sesi', async () => {
  const { qc, catatan, opsi } = pasang(() => SEKOLAH_MANDIRI);
  await qc.fetchQuery(opsi());
  assert.equal(catatan.muatUlang, 0);
  assert.equal(opsi().staleTime({ state: { data: SEKOLAH_MANDIRI } }), Infinity);
  assert.equal(opsi().staleTime({ state: { data: PENUH } }), 5 * 60 * 1000);
  qc.clear();
});

test('daftar dimuat ulang sesudah jawaban penuh, tidak sesudah jawaban yang dilewati', () => {
  assert.equal(perluMuatUlang(PENUH), true);
  // Hitungan tidak mencatat perubahan nama atau NIS murid, jadi jawaban penuh tanpa hitungan tetap memuat ulang.
  assert.equal(perluMuatUlang({ ...PENUH, kelas: { dibuat: 0, diperbarui: 0, lepas: 0 }, murid: { ditambah: 0, keluar: 0, kembali: 0 } }), true);
  assert.equal(perluMuatUlang(DILEWATI), false);
  assert.equal(perluMuatUlang({ terhubung: false, alasan: 'TANPA_SEMESTER_AKTIF', dilewati: false, peringatan: [] }), false);
  assert.equal(perluMuatUlang({ terhubung: false, alasan: 'TANPA_PENUGASAN_BERJADWAL', dilewati: false, kelas: { lepas: 1 } }), true);
  assert.equal(perluMuatUlang(null), false);
});

/** Klien kueri dan perekam untuk satu percobaan. */
function pasang(jawab, { sesi = () => 1 } = {}) {
  const qc = new QueryClient();
  const catatan = { kiriman: [], muatUlang: 0, jeda: [] };
  const asli = qc.invalidateQueries.bind(qc);
  qc.invalidateQueries = (saringan) => {
    assert.deepEqual(saringan, { queryKey: ['lad', 'kelas'] });
    catatan.muatUlang += 1;
    return asli(saringan);
  };
  const alat = {
    qc,
    kirim: async (paksa) => { catatan.kiriman.push(paksa); return jawab(paksa); },
    sesi,
    jeda: async (detik) => { catatan.jeda.push(detik); },
  };
  const opsi = (tambahan = {}) => opsiSinkron({ ...alat, userId: 7, ...tambahan });
  return { qc, catatan, opsi };
}

const selesaiSemua = () => new Promise((selesai) => { setTimeout(selesai, 5); });

test('pasang lepas pasang (StrictMode) dan buka halaman lagi hanya memanggil sekali', async () => {
  const { qc, catatan, opsi } = pasang(() => PENUH);
  const buka = () => new QueryObserver(qc, opsi()).subscribe(() => {});
  buka()();
  const lepasBeranda = buka();
  await selesaiSemua();
  lepasBeranda();
  buka()();
  buka()();
  await selesaiSemua();
  assert.deepEqual(catatan.kiriman, [false]);
  assert.equal(catatan.muatUlang, 1);
  qc.clear();
});

test('fokus jendela dan jaringan kembali tidak memicu sinkron', () => {
  const { opsi } = pasang(() => PENUH);
  assert.equal(opsi().refetchOnWindowFocus, false);
  assert.equal(opsi().refetchOnReconnect, false);
  assert.equal(opsi().retry, false);
});

test('tombol Perbarui memakai paksa true walau hasil sebelumnya masih segar', async () => {
  const { qc, catatan, opsi } = pasang(() => PENUH);
  await qc.fetchQuery(opsi());
  await qc.fetchQuery(opsi());
  await qc.fetchQuery(opsi({ paksa: true }));
  assert.deepEqual(catatan.kiriman, [false, true]);
  qc.clear();
});

test('putaran yang belum selesai dilanjutkan pada pembukaan berikutnya', async () => {
  const { qc, catatan, opsi } = pasang(() => ({ ...PENUH, selesai: false, gagal: [{ nama_kelas: 'VII D', mapel: 'Fikih', kode: 'SINKRON_KELAS_GAGAL' }] }));
  await qc.fetchQuery(opsi());
  await qc.fetchQuery(opsi());
  assert.deepEqual(catatan.kiriman, [false, false]);
  qc.clear();
});

test('409 SINKRON_BERJALAN bukan galat: tunggu Retry-After, muat ulang daftar sekali, tanpa kirim ulang', async () => {
  const { qc, catatan, opsi } = pasang(() => { throw galatServer(409, { kode: 'SINKRON_BERJALAN', msg: 'Sinkron sedang berjalan' }, { 'retry-after': '10' }); });
  const hasil = await qc.fetchQuery(opsi());
  assert.deepEqual(hasil, { berjalan: true });
  assert.deepEqual(catatan.jeda, [10]);
  assert.equal(catatan.muatUlang, 1);
  assert.equal(catatan.kiriman.length, 1);
  qc.clear();
});

test('Retry-After kosong atau bukan bilangan: 5 detik, dan tidak pernah lebih dari 60', () => {
  assert.equal(detikTunggu(galatServer(409)), 5);
  assert.equal(detikTunggu(galatServer(409, {}, { 'retry-after': 'nanti' })), 5);
  assert.equal(detikTunggu(galatServer(409, {}, { 'retry-after': '3600' })), 60);
});

test('rute sinkron 404 (backend lama) diam: tanpa galat dan tanpa muat ulang', async () => {
  const { qc, catatan, opsi } = pasang(() => { throw galatServer(404, { error: 'Endpoint not found' }); });
  assert.equal(await qc.fetchQuery(opsi()), null);
  assert.equal(catatan.muatUlang, 0);
  qc.clear();
});

test('jaringan putus, 403, 429, dan 500 tetap galat, tanpa muat ulang dan tanpa ulang otomatis', async () => {
  for (const galat of [
    Object.assign(new Error('Network Error'), { isAxiosError: true, code: 'ERR_NETWORK' }),
    galatServer(403, { msg: 'Akses ditolak' }),
    galatServer(429, { kode: 'TERLALU_BANYAK_PERMINTAAN' }),
    galatServer(409, { kode: 'LAIN' }),
    galatServer(500),
  ]) {
    const { qc, catatan, opsi } = pasang(() => { throw galat; });
    await assert.rejects(qc.fetchQuery(opsi()));
    assert.equal(catatan.muatUlang, 0);
    assert.equal(catatan.kiriman.length, 1);
    qc.clear();
  }
});

test('habis waktu di klien memuat ulang daftar karena server mungkin sudah menulis, tanpa kirim ulang', async () => {
  const { qc, catatan, opsi } = pasang(() => { throw Object.assign(new Error('timeout'), { isAxiosError: true, code: 'ECONNABORTED' }); });
  await assert.rejects(qc.fetchQuery(opsi()));
  assert.equal(catatan.muatUlang, 1);
  assert.equal(catatan.kiriman.length, 1);
  qc.clear();
});

test('muat pertama daftar yang masih berjalan dibuang: yang dibaca sebelum sinkron selesai tidak boleh tersisa', async () => {
  const { qc, opsi } = pasang(() => PENUH);
  let bacaan = 0;
  let lepasPertama;
  const lepas = new QueryObserver(qc, {
    queryKey: ['lad', 'kelas', 'ringkasan'],
    queryFn: () => {
      bacaan += 1;
      if (bacaan === 1) return new Promise((selesai) => { lepasPertama = () => selesai('sebelum sinkron'); });
      return 'sesudah sinkron';
    },
  }).subscribe(() => {});
  await qc.fetchQuery(opsi());
  lepasPertama();
  await selesaiSemua();
  assert.equal(bacaan, 2);
  assert.equal(qc.getQueryData(['lad', 'kelas', 'ringkasan']), 'sesudah sinkron');
  lepas();
  qc.clear();
});

test('jawaban yang tiba sesudah ganti akun tidak memuat ulang daftar akun berikutnya', async () => {
  for (const akhir of [() => PENUH, () => { throw galatServer(409, { kode: 'SINKRON_BERJALAN' }); }]) {
    let nomor = 1;
    let lepas;
    const tahan = new Promise((selesai) => { lepas = selesai; });
    const { qc, catatan, opsi } = pasang(async () => { await tahan; return akhir(); }, { sesi: () => nomor });
    const janji = qc.fetchQuery(opsi());
    nomor = 2; // keluar lalu masuk akun lain
    lepas();
    await janji;
    assert.equal(catatan.muatUlang, 0);
    qc.clear();
  }
});

test('kunci kueri memuat akun dan tidak berawalan daftar kelas (invalidasi daftar tidak mengulang sinkron)', () => {
  assert.deepEqual(kunciSinkron(7), ['lad', 'sinkron', 7]);
  assert.notDeepEqual(kunciSinkron(7), kunciSinkron(8));
});

test('ringkasHasil: gagal, menunggu persetujuan, dan peringatan; bentuk dilewati tidak punya apa pun', () => {
  assert.deepEqual(ringkasHasil(DILEWATI), { gagal: [], belumSelesai: false, menunggu: [], peringatan: [] });
  assert.deepEqual(ringkasHasil(null), { gagal: [], belumSelesai: false, menunggu: [], peringatan: [] });
  const r = ringkasHasil({
    ...PENUH,
    selesai: false,
    gagal: [{ nama_kelas: 'VII D', mapel: 'Akidah Akhlak', kode: 'SINKRON_KELAS_GAGAL' }],
    menunggu_konfirmasi: [{ kelas_mapel_id: 31, nama_kelas: 'VII A' }],
    peringatan: [{ kode: 'NIS_GANDA', pesan: 'NIS ganda dikosongkan', jumlah: 2 }, { kode: 'LAIN', pesan: 'Catatan lain' }],
  });
  assert.equal(r.belumSelesai, true);
  assert.deepEqual(r.gagal, ['VII D · Akidah Akhlak']);
  assert.deepEqual(r.menunggu, [{ id: 31, nama: 'VII A' }]);
  assert.deepEqual(r.peringatan, ['NIS ganda dikosongkan (2)', 'Catatan lain']);
});

const TOMBOL_BUAT = /Tambah Kelas|Impor/;

test('pesan daftar kosong: backend lama dan guru mandiri tidak berubah', () => {
  assert.equal(pesanKosongKelas({ bolehBuat: true, sinkron: false }), PESAN_KOSONG_BAWAAN);
  assert.equal(PESAN_KOSONG_BAWAAN, 'Belum ada kelas. Pilih Tambah Kelas lalu isi daftar murid, struktur TP, dan nilainya, atau Impor dari Blanko bila nilai sudah ada di Excel.');
});

test('pesan daftar kosong menurut alasan, tanpa menawarkan tombol yang disembunyikan', () => {
  const pesan = (alasan, lain = {}) => pesanKosongKelas({ bolehBuat: false, sinkron: true, alasan, ...lain });
  assert.match(pesan('TANPA_SEMESTER_AKTIF'), /semester aktif/);
  assert.match(pesan('TANPA_PENUGASAN_BERJADWAL'), /jadwal mengajar/);
  assert.match(pesan('SEKOLAH_MANDIRI'), /mandiri/);
  assert.match(pesan('ALASAN_BARU'), /jadwal Abseninaja/);
  assert.match(pesan(undefined, { memuat: true }), /Mengambil kelas/);
  assert.match(pesan(undefined, { sinkron: false }), /belum tersedia/);
  for (const alasan of ['TANPA_SEMESTER_AKTIF', 'TANPA_PENUGASAN_BERJADWAL', 'SEKOLAH_MANDIRI', 'ALASAN_BARU', undefined]) {
    for (const sinkron of [true, false]) {
      const teks = pesanKosongKelas({ bolehBuat: false, sinkron, alasan });
      assert.doesNotMatch(teks, TOMBOL_BUAT, `${alasan} ${sinkron}`);
      assert.doesNotMatch(teks, /\bAnda\b|siswa/);
    }
  }
});

test('akun yang masih boleh membuat kelas tetap diberi tahu jalannya walau ada alasan sinkron', () => {
  assert.match(pesanKosongKelas({ bolehBuat: true, sinkron: true, alasan: 'TANPA_PENUGASAN_BERJADWAL' }), /jadwal mengajar.*Tambah Kelas/);
});

test('kelas yang sudah tersambung keluar dari daftar menunggu tanpa permintaan, kelas lain tetap menunggu', async () => {
  const qc = new QueryClient();
  let dikirim = 0;
  const alat = {
    qc, userId: 7, kirim: async () => { dikirim += 1; return { ...PENUH, menunggu_konfirmasi: [{ kelas_mapel_id: 31, nama_kelas: 'VII A' }, { kelas_mapel_id: 32, nama_kelas: 'VII B' }], peringatan: [{ pesan: 'x' }] }; },
    sesi: () => 1,
  };
  await qc.fetchQuery(opsiSinkron(alat));
  const awal = qc.getQueryData(kunciSinkron(7));
  keluarkanDariMenunggu({ qc, userId: 7, kelasId: '31' });
  const sesudah = qc.getQueryData(kunciSinkron(7));
  assert.deepEqual(sesudah.menunggu_konfirmasi, [{ kelas_mapel_id: 32, nama_kelas: 'VII B' }]);
  assert.deepEqual(ringkasHasil(sesudah).menunggu, [{ id: 32, nama: 'VII B' }]);
  assert.deepEqual(sesudah.peringatan, awal.peringatan, 'bagian lain jawaban tidak berubah');
  assert.equal(sesudah.dilewati, false);
  assert.equal(dikirim, 1, 'tidak ada permintaan tambahan');
  // Kelas yang tidak menunggu: objek yang sama, tanpa menyiarkan perubahan.
  keluarkanDariMenunggu({ qc, userId: 7, kelasId: 99 });
  assert.equal(qc.getQueryData(kunciSinkron(7)), sesudah);
  keluarkanDariMenunggu({ qc, userId: 7, kelasId: 32 });
  assert.deepEqual(ringkasHasil(qc.getQueryData(kunciSinkron(7))).menunggu, []);
  assert.equal(dikirim, 1);
});

test('keluar dari daftar menunggu tidak membuat cache baru, tidak menyentuh akun lain, dan mengikuti sesi', async () => {
  const qc = new QueryClient();
  keluarkanDariMenunggu({ qc, userId: 7, kelasId: 31 });
  assert.equal(qc.getQueryData(kunciSinkron(7)), undefined, 'tanpa jawaban sinkron tidak ada yang dibuat');
  const ada = { ...PENUH, menunggu_konfirmasi: [{ kelas_mapel_id: 31, nama_kelas: 'VII A' }] };
  qc.setQueryData(kunciSinkron(7), ada);
  qc.setQueryData(kunciSinkron(8), ada);
  keluarkanDariMenunggu({ qc, userId: 7, kelasId: 31, masihSah: () => false });
  assert.equal(qc.getQueryData(kunciSinkron(7)), ada, 'sesi sudah berganti: tidak menulis');
  keluarkanDariMenunggu({ qc, userId: 7, kelasId: 31 });
  assert.deepEqual(qc.getQueryData(kunciSinkron(7)).menunggu_konfirmasi, []);
  assert.equal(qc.getQueryData(kunciSinkron(8)), ada, 'akun lain tidak tersentuh');
  // Jawaban tanpa daftar menunggu (dilewati, berjalan, null) dibiarkan.
  [DILEWATI, { berjalan: true }, null].forEach((bentuk, i) => {
    qc.setQueryData(kunciSinkron(20 + i), bentuk);
    keluarkanDariMenunggu({ qc, userId: 20 + i, kelasId: 31 });
    assert.equal(qc.getQueryData(kunciSinkron(20 + i)), bentuk);
  });
});

// Sinkron yang sudah berjalan sebelum kelas tersambung kembali dan jawabannya tiba belakangan (LadKelas memasang sinkron
// dan sambungan bersamaan): jawaban itu masih memuat kelas yang baru tersambung.
const MENUNGGU_DUA = [{ kelas_mapel_id: 31, nama_kelas: 'VII A' }, { kelas_mapel_id: 32, nama_kelas: 'VII B' }];
const jawabanMenunggu = () => ({ ...PENUH, menunggu_konfirmasi: MENUNGGU_DUA.map((k) => ({ ...k })), peringatan: [{ pesan: 'x' }] });
const tahan = () => {
  let lepas;
  const janji = new Promise((selesai) => { lepas = selesai; });
  return { janji, lepas };
};
const menungguDi = (qc, userId = 7) => ringkasHasil(qc.getQueryData(kunciSinkron(userId))).menunggu.map((k) => k.id);

test('sinkron yang sedang berjalan tidak menghidupkan lagi kelas yang dikeluarkan sebelum jawabannya tiba', async () => {
  const qc = new QueryClient();
  const tertahan = tahan();
  let dikirim = 0;
  const alat = { qc, userId: 7, kirim: async () => { dikirim += 1; await tertahan.janji; return jawabanMenunggu(); }, sesi: () => 1 };
  const berjalan = qc.fetchQuery(opsiSinkron(alat));
  keluarkanDariMenunggu({ qc, userId: 7, kelasId: 31 });
  assert.equal(qc.getQueryData(kunciSinkron(7)), undefined, 'belum ada jawaban: tidak ada cache yang dibuat');
  tertahan.lepas();
  const hasil = await berjalan;
  assert.deepEqual(menungguDi(qc), [32], 'kelas 31 tidak hidup lagi, kelas lain tetap menunggu');
  assert.deepEqual(hasil.menunggu_konfirmasi.map((k) => k.kelas_mapel_id), [32]);
  assert.deepEqual(hasil.peringatan, [{ pesan: 'x' }], 'bagian lain jawaban tidak berubah');
  assert.equal(dikirim, 1, 'tanpa permintaan tambahan');
});

test('kelas yang dikeluarkan saat jawaban lama tersimpan dan sinkron paksa sedang berjalan juga disaring', async () => {
  const qc = new QueryClient();
  qc.setQueryData(kunciSinkron(7), jawabanMenunggu());
  const tertahan = tahan();
  const alat = { qc, userId: 7, kirim: async () => { await tertahan.janji; return jawabanMenunggu(); }, sesi: () => 1 };
  const berjalan = qc.fetchQuery({ ...opsiSinkron(alat), staleTime: 0 });
  keluarkanDariMenunggu({ qc, userId: 7, kelasId: 31 });
  assert.deepEqual(menungguDi(qc), [32], 'jawaban tersimpan langsung disaring');
  tertahan.lepas();
  await berjalan;
  assert.deepEqual(menungguDi(qc), [32]);
});

test('sinkron baru sesudah kelas dikeluarkan tetap dapat melaporkan kelas itu bila terputus lagi', async () => {
  const qc = new QueryClient();
  const tertahan = tahan();
  const alat = { qc, userId: 7, kirim: async () => { await tertahan.janji; return jawabanMenunggu(); }, sesi: () => 1 };
  const lama = qc.fetchQuery(opsiSinkron(alat));
  keluarkanDariMenunggu({ qc, userId: 7, kelasId: 31 });
  tertahan.lepas();
  await lama;
  assert.deepEqual(menungguDi(qc), [32]);
  await qc.fetchQuery(opsiSinkron({ ...alat, kirim: async () => jawabanMenunggu(), paksa: true }));
  assert.deepEqual(menungguDi(qc), [31, 32], 'putaran baru tidak membawa pengecualian putaran lama');
});

test('pengecualian tidak bocor ke akun lain, ke sesi lain, dan tidak tersisa sesudah putaran selesai', async () => {
  const qc = new QueryClient();
  const tertahan = tahan();
  const jawab = async () => { await tertahan.janji; return jawabanMenunggu(); };
  let sesiKini = 1;
  const akun7 = qc.fetchQuery(opsiSinkron({ qc, userId: 7, kirim: jawab, sesi: () => sesiKini }));
  const akun8 = qc.fetchQuery(opsiSinkron({ qc, userId: 8, kirim: jawab, sesi: () => 1 }));
  keluarkanDariMenunggu({ qc, userId: 7, kelasId: 31 });
  // Sesi berganti selagi putaran akun 7 berjalan: jawabannya milik akun lama dan tidak disaring atau dinilai ulang.
  sesiKini = 2;
  keluarkanDariMenunggu({ qc, userId: 7, kelasId: 32, masihSah: () => false });
  tertahan.lepas();
  const hasil7 = await akun7;
  await akun8;
  assert.deepEqual(menungguDi(qc, 8), [31, 32], 'akun lain tidak tersentuh');
  assert.deepEqual(hasil7.menunggu_konfirmasi.map((k) => k.kelas_mapel_id), [31, 32], 'jawaban sesi lama tidak disaring dengan catatan sesi baru');
  assert.equal(qc.getQueryData(kunciSinkron(7)).menunggu_konfirmasi.length, 2);
  // Sesi tidak sah tidak mencatat: putaran sesudahnya yang berjalan tidak kehilangan kelas 32.
  const kedua = tahan();
  const baru = qc.fetchQuery({ ...opsiSinkron({ qc, userId: 7, kirim: async () => { await kedua.janji; return jawabanMenunggu(); }, sesi: () => 2, paksa: true }) });
  keluarkanDariMenunggu({ qc, userId: 7, kelasId: 32, masihSah: () => false });
  kedua.lepas();
  await baru;
  assert.deepEqual(menungguDi(qc), [31, 32], 'keluarkanDariMenunggu yang tidak sah tidak mencatat apa pun');
  // Tanpa putaran berjalan, mengeluarkan kelas tidak menyisakan catatan apa pun yang dapat menyaring putaran berikutnya.
  keluarkanDariMenunggu({ qc, userId: 7, kelasId: 31 });
  await qc.fetchQuery(opsiSinkron({ qc, userId: 7, kirim: async () => jawabanMenunggu(), sesi: () => 2, paksa: true }));
  assert.deepEqual(menungguDi(qc), [31, 32], 'putaran baru tidak membawa catatan apa pun');
});

test('putaran yang gagal atau sinkron lain yang berjalan juga dilepas, dan jawaban tanpa daftar dibiarkan', async () => {
  const qc = new QueryClient();
  const gagal = qc.fetchQuery(opsiSinkron({ qc, userId: 7, kirim: async () => { throw galatServer(500); }, sesi: () => 1 })).catch((e) => e);
  keluarkanDariMenunggu({ qc, userId: 7, kelasId: 31 });
  assert.equal((await gagal).response.status, 500);
  const dilewati = await qc.fetchQuery(opsiSinkron({ qc, userId: 7, kirim: async () => DILEWATI, sesi: () => 1, paksa: true }));
  assert.equal(dilewati, DILEWATI, 'objek yang sama bila tidak ada yang disaring');
  const berjalan = tahan();
  const sibuk = qc.fetchQuery(opsiSinkron({
    qc, userId: 7, paksa: true, sesi: () => 1, kirim: async () => { throw galatServer(409, { kode: 'SINKRON_BERJALAN' }); }, jeda: () => berjalan.janji,
  }));
  keluarkanDariMenunggu({ qc, userId: 7, kelasId: 31 });
  berjalan.lepas();
  assert.deepEqual(await sibuk, { berjalan: true });
});
