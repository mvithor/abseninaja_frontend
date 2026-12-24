// Aturan formulir tugas dan kiriman per kelas (kontrak bagian 2, 5, 10). Semua data karangan.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  badanBuat, badanUbah, ISIAN_TUGAS_AWAL, isianDari, kelasDariJadwal, periksaTugas,
} from './aturanTugas.js';
import { periksaBerkas, sumberLampiran, tautanAman } from './aturanBerkas.js';
import { belumTerunggah, keadaanKelas, kirimSatuKelas, kirimSemua, kunciBaru, ringkasKelas } from './kirimKelas.js';
import { buatApiPenilaian } from '../penilaian-bersama/apiPenilaian.js';

const HARI_INI = '2026-12-24';
const isian = (lain = {}) => ({ ...ISIAN_TUGAS_AWAL, offeringIds: ['o1'], judul: 'Latihan satu', tenggat: '2026-12-30', ...lain });

describe('formulir tugas', () => {
  it('tenggat dikirim sebagai tanggal saja, angka kosong null, metadata membawa sifat dan kategori', () => {
    const b = badanBuat(isian({ sifat: 'KELOMPOK' }), 'o2', 'uuid');
    assert.equal(b.due_at, '2026-12-30');
    assert.deepEqual([b.offering_id, b.kunci_buat, b.kkm, b.max_score, b.late_until, b.target_siswa_ids], ['o2', 'uuid', null, null, null, null]);
    assert.deepEqual(b.metadata, { jenis_tugas: 'KELOMPOK', kategori_tugas: 'HARIAN' });
    assert.ok(!('status' in b) && !('publish_at' in b));
  });

  it('PTS dan PAS selalu murid tertentu, dan murid wajib dipilih', () => {
    assert.equal(badanBuat(isian({ kategori: 'PTS', murid: ['m2', 'm1'] }), 'o1').target_mode, 'SELECTED');
    assert.ok(periksaTugas(isian({ kategori: 'PAS' }), { hariIni: HARI_INI }).murid);
    assert.deepEqual(periksaTugas(isian(), { hariIni: HARI_INI }), {});
  });

  it('tenggat minimal hari ini; draf lama lewat tenggat boleh disimpan tetapi tidak diterbitkan', () => {
    const lewat = isian({ tenggat: '2026-12-20' });
    assert.ok(periksaTugas(lewat, { hariIni: HARI_INI }).tenggat);
    assert.equal(periksaTugas(lewat, { hariIni: HARI_INI, awal: lewat }).tenggat, undefined);
    assert.ok(periksaTugas(lewat, { hariIni: HARI_INI, awal: lewat, terbitkan: true }).tenggat);
    assert.ok(periksaTugas(isian({ terlambat: true, batasTerlambat: '2026-12-29' }), { hariIni: HARI_INI }).batasTerlambat);
  });

  it('PUT hanya bidang yang berubah; tenggat lama tidak ikut; pasangan terlambat dan sasaran dikirim bersama', () => {
    const awal = isian({ tenggat: '2026-12-20' });
    assert.deepEqual(badanUbah(awal, awal), {});
    assert.deepEqual(badanUbah({ ...awal, judul: 'Latihan dua' }, awal), { judul: 'Latihan dua' });
    assert.deepEqual(badanUbah({ ...awal, terlambat: true, batasTerlambat: '2026-12-31' }, awal), { allow_late: true, late_until: '2026-12-31' });
    assert.deepEqual(badanUbah({ ...awal, sasaran: 'SELECTED', murid: ['m1'] }, awal), { target_mode: 'SELECTED', target_siswa_ids: ['m1'] });
    assert.deepEqual(badanUbah({ ...awal, offeringIds: ['o9'] }, awal), { offering_id: 'o9' });
  });

  it('tugas terbit hanya mengirim bidang yang masih boleh; metadata lama digabung saat draf', () => {
    const awal = isian();
    const baru = { ...awal, judul: 'Baru', kkm: '70', mode: 'LINK' };
    assert.deepEqual(badanUbah(baru, awal, { sudahTerbit: true }), { judul: 'Baru' });
    assert.deepEqual(badanUbah({ ...awal, sifat: 'INDIVIDU' }, awal, { metadata: { lain: 1 } }).metadata, { lain: 1, jenis_tugas: 'INDIVIDU', kategori_tugas: 'HARIAN' });
  });

  it('isian dari rincian memakai tanggal menurut zona sekolah, dari prefill memakai due_date', () => {
    assert.equal(isianDari({ due_at: '2026-12-21T16:59:59.000Z' }, 'Asia/Jakarta').tenggat, '2026-12-21');
    assert.equal(isianDari({ due_at: '2026-12-21T16:59:59.000Z' }, 'Asia/Jayapura').tenggat, '2026-12-22');
    assert.equal(isianDari({ due_date: '2026-12-25', max_attachments: 0 }, 'Asia/Jakarta').maksLampiran, '0');
  });

  it('satu kelas sekali walau punya beberapa jadwal', () => {
    const kelas = kelasDariJadwal([{ mapel_id: 4, label: 'Matematika', slots: [{ offering_id: 'a', kelas: 'VII A' }, { offering_id: 'a', kelas: 'VII A' }, { offering_id: 'b', kelas: 'VII B' }] }]);
    assert.deepEqual(kelas.map((k) => k.offeringId), ['a', 'b']);
  });
});

describe('berkas dan tautan', () => {
  it('hanya http dan https yang menjadi tautan', () => {
    assert.equal(tautanAman('https://contoh.sch.id/a'), 'https://contoh.sch.id/a');
    ['javascript:alert(1)', 'data:text/html,x', 'contoh.sch.id', '', null].forEach((u) => assert.equal(tautanAman(u), null));
    assert.equal(sumberLampiran({ id: 1, link_url: 'javascript:x' }).url, null);
  });

  it('jalur unduh di luar /api/v1 tidak diambil dengan token', () => {
    assert.equal(sumberLampiran({ id: 1, file_name: 'a.pdf', berkas: { unduh: 'https://lain.tiruan/x' } }).privat, null);
    assert.ok(sumberLampiran({ id: 1, berkas: { unduh: '/api/v1/berkas/1', nama: 'a.pdf' } }).privat);
  });

  it('jumlah berkas menghitung yang sudah terunggah', () => {
    const b = { name: 'a.pdf', size: 10, type: 'application/pdf' };
    assert.match(periksaBerkas([b, b], { sudah: 2, maks: 3 }), /paling banyak 3/);
    assert.equal(periksaBerkas([b], { sudah: 0, maks: 3 }), '');
  });

  it('sesudah unggahan yang tidak pasti, hanya berkas yang belum ada di server dikirim', () => {
    const sisa = belumTerunggah([{ name: 'a', size: 1 }, { name: 'a', size: 1 }, { name: 'b', size: 2 }], [{ file_name: 'a', file_size: 1 }]);
    assert.deepEqual(sisa.map((b) => b.name), ['a', 'b']);
  });

  it('gambar dikodekan ulang server (ukuran berubah) dan namanya dibersihkan: tetap dikenali; dokumen tetap menurut ukuran', () => {
    const berkas = [
      { name: ' .foto "1".JPG', size: 5000, type: 'image/jpeg' },
      { name: 'papan.heic', size: 900, type: '' },
      { name: 'soal.pdf', size: 20, type: 'application/pdf' },
    ];
    const sisa = belumTerunggah(berkas, [
      { file_name: 'foto 1.JPG', file_size: 100 }, { file_name: 'papan.heic', file_size: 77 }, { file_name: 'soal.pdf', file_size: 10 },
    ]);
    assert.deepEqual(sisa.map((b) => b.name), ['soal.pdf']);
  });
});

const galat = (status, data = {}) => Object.assign(new Error('x'), { response: { status, data, headers: {} } });

/** Server tiruan: mencatat urutan panggilan; `gagal[nama]` dilempar sekali. */
const server = ({ gagal = {}, sudahAda = null, rincian = {} } = {}) => {
  const catatan = [];
  const panggil = (nama, hasil) => async (...a) => {
    catatan.push([nama, ...a.filter((x) => x !== undefined)]);
    if (gagal[nama]) { const g = gagal[nama]; delete gagal[nama]; throw g; }
    return typeof hasil === 'function' ? hasil(...a) : hasil;
  };
  return {
    catatan,
    nama: () => catatan.map((c) => c[0]),
    api: {
      buatTugas: panggil('buat', (d) => (sudahAda ? { already_exists: true, data: sudahAda } : { data: { id: `t-${d.offering_id}`, status: 'DRAFT' } })),
      rincianTugas: panggil('rincian', { status: 'DRAFT', lampiran: [], ...rincian }),
      ubahTugas: panggil('ubah', {}),
      terbitkanTugas: panggil('terbit', {}),
    },
    unggah: panggil('unggah', {}),
  };
};

const kirim = (s, keadaan, lain = {}) => kirimSatuKelas({
  api: s.api, unggah: s.unggah, keadaan, buat: (off) => ({ offering_id: off, kunci_buat: 'k' }), ubah: () => ({ judul: 'baru' }), ...lain,
});

describe('kirim per kelas', () => {
  const berkas = [{ name: 'a.pdf', size: 1 }];

  it('buat, unggah, lalu terbit; satu permintaan per langkah', async () => {
    const s = server();
    const k = await kirim(s, keadaanKelas('o1'), { berkas, terbitkan: true });
    assert.deepEqual(s.nama(), ['buat', 'unggah', 'terbit']);
    assert.deepEqual([k.selesai, k.status, k.id], [true, 'PUBLISHED', 't-o1']);
  });

  it('unggah gagal: tetap draf; ulang memperbarui draf yang sama tanpa membuat baru', async () => {
    const s = server({ gagal: { unggah: galat(400, { msg: 'Format ditolak' }) } });
    const k = await kirim(s, keadaanKelas('o1'), { berkas, terbitkan: true });
    assert.equal(k.selesai, false);
    assert.match(ringkasKelas(k), /tersimpan sebagai draf\. Format ditolak/);
    const k2 = await kirim(s, k, { berkas, terbitkan: true });
    assert.deepEqual(s.nama(), ['buat', 'unggah', 'rincian', 'ubah', 'unggah', 'terbit']);
    assert.equal(k2.selesai, true);
  });

  it('terbit sudah sampai tetapi jawabannya hilang: ulang tidak mengubah atau menerbitkan lagi', async () => {
    const s = server({ gagal: { terbit: new Error('putus') }, rincian: { status: 'PUBLISHED' } });
    const k = await kirim(s, keadaanKelas('o1'), { terbitkan: true });
    assert.equal(k.jenisGalat, 'jaringan');
    const k2 = await kirim(s, k, { terbitkan: true });
    assert.deepEqual(s.nama(), ['buat', 'terbit', 'rincian']);
    assert.deepEqual([k2.selesai, k2.status], [true, 'PUBLISHED']);
  });

  it('kunci buat yang sama sudah sampai: isi terbaru ditulis dulu, lampiran yang sudah ada tidak dikirim lagi', async () => {
    const s = server({ sudahAda: { id: 'lama', status: 'DRAFT' }, rincian: { lampiran: [{ file_name: 'a.pdf', file_size: 1 }] } });
    const k = await kirim(s, keadaanKelas('o1'), { berkas, terbitkan: true });
    assert.deepEqual(s.nama(), ['buat', 'rincian', 'ubah', 'terbit']);
    assert.equal(k.id, 'lama');
  });

  const foto = [{ name: 'image.jpg', size: 5000, type: 'image/jpeg' }];

  it('gambar sudah tersimpan tetapi jawabannya hilang: ulang tidak mengunggah gambar yang sama lagi', async () => {
    const tersimpan = [];
    const s = server();
    s.api.rincianTugas = async () => ({ status: 'DRAFT', lampiran: [...tersimpan] });
    s.unggah = async () => { tersimpan.push({ id: 'l-baru', file_name: 'image.jpg', file_size: 800 }); throw new Error('putus'); };
    const k = await kirim(s, keadaanKelas('o1', 't-1'), { berkas: foto, terbitkan: true });
    assert.equal(k.selesai, false);
    const lagi = [];
    s.unggah = async (...a) => lagi.push(a);
    const k2 = await kirim(s, k, { berkas: foto, terbitkan: true });
    assert.deepEqual([lagi.length, k2.selesai, k2.status], [0, true, 'PUBLISHED']);
  });

  it('lampiran lama bernama sama tidak menggantikan gambar baru yang unggahannya gagal', async () => {
    const s = server({ gagal: { unggah: new Error('putus') }, rincian: { lampiran: [{ id: 'l-lama', file_name: 'image.jpg', file_size: 800 }] } });
    const k = await kirim(s, keadaanKelas('o1', 't-1'), { berkas: foto });
    const k2 = await kirim(s, k, { berkas: foto });
    assert.equal(s.nama().filter((n) => n === 'unggah').length, 2);
    assert.equal(k2.selesai, true);
  });

  it('kelas gagal tidak menghentikan kelas lain; hanya yang belum selesai diulang', async () => {
    const s = server({ gagal: { buat: galat(409, { msg: 'Semester terkunci' }) } });
    const satu = (k) => kirim(s, k);
    const hasil = await kirimSemua([keadaanKelas('o1'), keadaanKelas('o2')], satu);
    assert.deepEqual(hasil.map((k) => k.selesai), [false, true]);
    s.catatan.length = 0;
    const lagi = await kirimSemua(hasil, satu);
    assert.deepEqual(s.nama(), ['buat']);
    assert.deepEqual(lagi.map((k) => k.selesai), [true, true]);
  });

  it('jaringan atau batas permintaan menghentikan antrean', async () => {
    const s = server({ gagal: { buat: galat(429) } });
    const hasil = await kirimSemua([keadaanKelas('o1'), keadaanKelas('o2')], (k) => kirim(s, k));
    assert.equal(s.nama().length, 1);
    assert.equal(ringkasKelas(hasil[1]), 'Belum dikirim.');
  });

  it('sesi berganti selagi tugas dibuat: berkas tidak diunggah dan tugas tidak diterbitkan', async () => {
    const s = server();
    let sah = true;
    const buatAsli = s.api.buatTugas;
    s.api.buatTugas = async (...a) => { const j = await buatAsli(...a); sah = false; return j; };
    const k = await kirim(s, keadaanKelas('o1'), { berkas, terbitkan: true, konfig: { sesiMasihSama: () => sah } });
    assert.deepEqual(s.nama(), ['buat']);
    assert.equal(k.selesai, false);
  });

  it('nilai maksimal 0 sampai 100; tugas lama di atas 100 lolos bila tidak diubah', () => {
    const isi = (nilaiMaks) => ({ ...ISIAN_TUGAS_AWAL, offeringIds: ['o'], judul: 'Judul', tenggat: '2026-12-30', nilaiMaks });
    const periksa = (nilaiMaks, awal = null) => periksaTugas(isi(nilaiMaks), { hariIni: '2026-12-24', awal }).nilaiMaks;
    assert.equal(periksa('100'), undefined);
    assert.equal(periksa('0'), undefined);
    assert.ok(periksa('101'));
    assert.ok(periksa('200', isi('100')));
    assert.equal(periksa('1000', isi('1000')), undefined);
  });

  it('kunci buat berbentuk UUID v4', () => {
    assert.match(kunciBaru(), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});

describe('rute klien', () => {
  it('semua di bawah /api/v1/guru atau /api/v1/lad; id diapit, bukan ditempel mentah', async () => {
    const jalur = [];
    const catat = async (u) => { jalur.push(u); return { data: {} }; };
    const api = buatApiPenilaian({ get: catat, post: catat, put: catat, delete: catat });
    await Promise.all([api.rincianTugas('a/b'), api.hapusLampiran('t', 'l'), api.tautkanTp('k', {}), api.pilihanTp('o'), api.nilaiAplikasi('k')]);
    assert.deepEqual(jalur, [
      '/api/v1/guru/tugas-mapel/a%2Fb', '/api/v1/guru/tugas-mapel/t/lampiran/l', '/api/v1/lad/kelas/k/nilai-aplikasi/tautan', '/api/v1/lad/aplikasi/pilihan-tp', '/api/v1/lad/kelas/k/nilai-aplikasi',
    ]);
  });
});
