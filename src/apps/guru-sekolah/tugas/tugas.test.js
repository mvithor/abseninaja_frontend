// Aturan formulir tugas dan kiriman per kelas (kontrak bagian 2, 5, 10). Semua data karangan.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  badanBuat, badanUbah, ISIAN_TUGAS_AWAL, isianDari, kelasDariJadwal, periksaTugas,
} from './aturanTugas.js';
import { periksaBerkas, sumberLampiran, tautanAman } from './aturanBerkas.js';
import { keadaanKelas, kirimSatuKelas, kirimSemua, kunciBaru, pilahUnggahan, ringkasKelas } from './kirimKelas.js';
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

  it('berkas dikenali hanya bila objeknya sama dengan yang pernah dikirim', () => {
    const a = { name: 'a.pdf', size: 1, lastModified: 10 };
    const asal = { l1: a };
    const lampiran = [{ id: 'lama', file_name: 'b.pdf' }, { id: 'l1', file_name: 'a.pdf' }];
    const pilah = (berkas) => {
      const { sisa, tertinggal } = pilahUnggahan(berkas, lampiran, asal, ['lama']);
      return [sisa.length, tertinggal.map((l) => l.id)];
    };
    assert.deepEqual(pilah([a]), [0, []]);
    assert.deepEqual(pilah([{ ...a }]), [1, ['l1']], 'pilih ulang dianggap baru walau metadatanya sama');
    assert.deepEqual(pilah([a, a]), [1, []], 'satu lampiran hanya mewakili satu berkas');
    assert.deepEqual(pilah([]), [0, ['l1']]);
    assert.equal(pilahUnggahan([a], [], {}, [], [a]).sisa.length, 0, 'berkas yang sudah dikirim tanpa jawaban tidak diunggah lagi');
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

  it('kunci buat yang sama sudah sampai: isi terbaru ditulis dulu, lalu berkas yang belum pernah dikirim diunggah', async () => {
    const s = server({ sudahAda: { id: 'lama', status: 'DRAFT' } });
    const k = await kirim(s, keadaanKelas('o1'), { berkas, terbitkan: true });
    assert.deepEqual(s.nama(), ['buat', 'rincian', 'ubah', 'unggah', 'terbit']);
    assert.equal(k.id, 'lama');
  });

  const foto = [{ name: 'image.jpg', size: 5000, type: 'image/jpeg', lastModified: 1 }];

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
    assert.deepEqual([lagi.length, k2.selesai, k2.status, k2.tertinggal.map((l) => l.id)], [0, false, 'DRAFT', ['l-baru']]);
    assert.match(ringkasKelas(k2), /Jawaban unggahan sebelumnya tidak diterima.*image\.jpg/);
    assert.ok(!s.nama().includes('terbit'));
    const k3 = await kirim(s, k2, { berkas: foto, terbitkan: true });
    assert.deepEqual([lagi.length, k3.selesai, k3.status], [0, true, 'PUBLISHED']);
  });

  it('lampiran lama bernama sama tidak menggantikan gambar baru yang unggahannya gagal', async () => {
    const s = server({ gagal: { unggah: new Error('putus') }, rincian: { lampiran: [{ id: 'l-lama', file_name: 'image.jpg', file_size: 800 }] } });
    const k = await kirim(s, keadaanKelas('o1', 't-1'), { berkas: foto });
    const k2 = await kirim(s, k, { berkas: foto });
    assert.equal(s.nama().filter((n) => n === 'unggah').length, 2);
    assert.equal(k2.selesai, true);
  });

  // Server tiruan yang menyimpan unggahan dan membalas ID menurut urutan unggah; `gagalTerbit` sekali membuat penerbitan
  // pertama tidak sampai, `balikRincian` membalik urutan lampiran pada GET rincian.
  const gudang = ({ gagalTerbit = false, balikRincian = false } = {}) => {
    const s = server({ gagal: gagalTerbit ? { terbit: new Error('putus') } : {} });
    const tersimpan = [];
    const dikirim = [];
    s.api.rincianTugas = async () => ({ status: 'DRAFT', lampiran: balikRincian ? [...tersimpan].reverse() : [...tersimpan] });
    s.unggah = async (_id, daftar) => ({
      data: {
        data: daftar.map((b) => {
          dikirim.push(b);
          const l = { id: `l-${tersimpan.length + 1}`, file_name: b.name, file_size: 77 };
          tersimpan.push(l);
          return l;
        }),
      },
    });
    return { s, dikirim, tersimpan, nama: () => s.nama() };
  };
  const gambarA = { name: 'soal.png', size: 100, type: 'image/png', lastModified: 1 };
  const gambarB = { name: 'soal.png', size: 250, type: 'image/png', lastModified: 2 };

  it('gambar diganti dengan gambar lain bernama sama: diunggah, lampiran lama ditampilkan, terbit menunggu guru', async () => {
    const g = gudang({ gagalTerbit: true });
    const k1 = await kirim(g.s, keadaanKelas('o1'), { berkas: [gambarA], terbitkan: true });
    const k2 = await kirim(g.s, k1, { berkas: [gambarB], terbitkan: true });
    assert.deepEqual(g.dikirim, [gambarA, gambarB]);
    assert.deepEqual([k2.selesai, k2.status, k2.tertinggal.map((l) => l.id)], [false, 'DRAFT', ['l-1']]);
    assert.match(ringkasKelas(k2), /Belum terbit.*soal\.png/);
    assert.equal(g.nama().filter((n) => n === 'terbit').length, 1);
    const k3 = await kirim(g.s, k2, { berkas: [gambarB], terbitkan: true });
    assert.deepEqual([k3.selesai, k3.status, g.dikirim.length], [true, 'PUBLISHED', 2]);
  });

  it('berkas pengganti bernama, berukuran, dan berwaktu ubah sama tetap diunggah', async () => {
    const g = gudang({ gagalTerbit: true });
    const k1 = await kirim(g.s, keadaanKelas('o1'), { berkas: [gambarA], terbitkan: true });
    const pengganti = { ...gambarA };
    const k2 = await kirim(g.s, k1, { berkas: [pengganti], terbitkan: true });
    assert.equal(g.dikirim[1], pengganti);
    assert.deepEqual([k2.status, k2.tertinggal.map((l) => l.id)], ['DRAFT', ['l-1']]);
    assert.equal(g.nama().filter((n) => n === 'terbit').length, 1);
  });

  it('dua gambar bernama sama satu unggahan: ID dipasangkan menurut jawaban POST, bukan urutan rincian', async () => {
    const g = gudang({ gagalTerbit: true, balikRincian: true });
    const k1 = await kirim(g.s, keadaanKelas('o1'), { berkas: [gambarA, gambarB], terbitkan: true });
    const k2 = await kirim(g.s, k1, { berkas: [gambarB], terbitkan: true });
    assert.deepEqual([k2.status, k2.tertinggal.map((l) => l.id), g.dikirim.length], ['DRAFT', ['l-1'], 2]);
  });

  it('jawaban unggahan hilang: semua lampiran yang tiba ditampilkan dulu, juga sesudah simpan draf', async () => {
    const g = gudang({ balikRincian: true });
    const unggahAsli = g.s.unggah;
    g.s.unggah = async (...a) => { await unggahAsli(...a); throw new Error('putus'); };
    const k1 = await kirim(g.s, keadaanKelas('o1'), { berkas: [gambarA, gambarB], terbitkan: true });
    g.s.unggah = unggahAsli;
    const k2 = await kirim(g.s, k1, { berkas: [gambarA, gambarB] });
    assert.deepEqual([k2.selesai, k2.tertinggal.map((l) => l.id).sort(), g.dikirim.length], [true, ['l-1', 'l-2'], 2]);
    const k3 = await kirim(g.s, { ...k2, selesai: false }, { berkas: [gambarA, gambarB], terbitkan: true });
    assert.deepEqual([k3.status, g.dikirim.length], ['PUBLISHED', 2]);
  });

  it('jawaban hilang lalu satu gambar dihapus: gambar lain tidak diunggah lagi, jadi tidak terbit ganda', async () => {
    const g = gudang({ balikRincian: true });
    const unggahAsli = g.s.unggah;
    g.s.unggah = async (...a) => { await unggahAsli(...a); throw new Error('putus'); };
    const k1 = await kirim(g.s, keadaanKelas('o1'), { berkas: [gambarA, gambarB], terbitkan: true });
    g.s.unggah = unggahAsli;
    const k2 = await kirim(g.s, k1, { berkas: [gambarA, gambarB], terbitkan: true });
    assert.deepEqual([k2.status, k2.tertinggal.length], ['DRAFT', 2]);
    assert.match(k2.galat, /tidak diunggah lagi.*batalkan pilihannya lalu pilih lagi/);
    g.tersimpan.splice(0, 1); // guru menghapus lampiran gambar A dari draf
    const sisa = k2.tertinggal.filter((l) => l.id !== 'l-1');
    const k3 = await kirim(g.s, { ...k2, tertinggal: sisa }, { berkas: [gambarA, gambarB], terbitkan: true });
    assert.deepEqual([k3.status, g.dikirim.length, g.tersimpan.map((l) => l.id)], ['PUBLISHED', 2, ['l-2']]);
  });

  it('berkas yang dipilih ulang sesudah jawaban hilang dianggap baru dan diunggah', async () => {
    const g = gudang();
    const unggahAsli = g.s.unggah;
    g.s.unggah = async (...a) => { await unggahAsli(...a); throw new Error('putus'); };
    const k1 = await kirim(g.s, keadaanKelas('o1'), { berkas: [gambarA] });
    g.s.unggah = unggahAsli;
    const k2 = await kirim(g.s, k1, { berkas: [gambarA] });
    const ulang = { ...gambarA };
    await kirim(g.s, { ...k2, selesai: false }, { berkas: [ulang] });
    assert.equal(g.dikirim[1], ulang);
  });

  it('pilihan berkas dibatalkan sesudah terunggah: tidak diterbitkan tanpa diketahui', async () => {
    const g = gudang({ gagalTerbit: true });
    const k1 = await kirim(g.s, keadaanKelas('o1'), { berkas: [gambarA], terbitkan: true });
    const k2 = await kirim(g.s, k1, { berkas: [], terbitkan: true });
    assert.deepEqual([k2.status, k2.tertinggal.map((l) => l.id), g.dikirim.length], ['DRAFT', ['l-1'], 1]);
  });

  it('kembali ke gambar pertama yang tidak pernah sampai: tetap diunggah, bukan diwakili gambar pengganti', async () => {
    const g = gudang();
    const unggahAsli = g.s.unggah;
    g.s.unggah = async () => { throw new Error('putus'); };
    const k1 = await kirim(g.s, keadaanKelas('o1'), { berkas: [gambarA] });
    g.s.unggah = async (...a) => { await unggahAsli(...a); throw new Error('putus'); };
    const k2 = await kirim(g.s, k1, { berkas: [gambarB] });
    g.s.unggah = unggahAsli;
    const k3 = await kirim(g.s, k2, { berkas: [gambarA] });
    assert.deepEqual(g.dikirim, [gambarB, gambarA]);
    assert.deepEqual(k3.tertinggal.map((l) => l.id), ['l-1']);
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

describe('terbit memeriksa lampiran yang tampil (lampiran_ids)', () => {
  // Meniru kontrak backend: terbit ditolak 409 bila `lampiran_ids` berbeda dari yang tersimpan. `sebelumTerbit` sekali
  // meniru tab lain yang mengubah lampiran sesudah rincian dibaca.
  const kontrak = (awal = []) => {
    const s = server();
    const g = { s, tersimpan: awal.map((id) => ({ id, file_name: `${id}.pdf` })), badan: [], sebelumTerbit: null, gagalBaca: null, nomor: 0 };
    s.api.rincianTugas = async () => {
      s.catatan.push(['rincian']);
      if (g.gagalBaca) { const e = g.gagalBaca; g.gagalBaca = null; throw e; }
      return { status: 'DRAFT', lampiran: [...g.tersimpan] };
    };
    s.api.terbitkanTugas = async (_id, data) => {
      s.catatan.push(['terbit']);
      g.badan.push(data);
      g.sebelumTerbit?.();
      g.sebelumTerbit = null;
      const dilihat = new Set(data.lampiran_ids);
      if (dilihat.size !== g.tersimpan.length || !g.tersimpan.every((l) => dilihat.has(l.id))) {
        throw galat(409, { kode: 'LAMPIRAN_BERUBAH', msg: 'Lampiran tugas ini sudah berubah sejak Anda membukanya.' });
      }
    };
    s.unggah = async (_id, daftar) => {
      s.catatan.push(['unggah']);
      return { data: { data: daftar.map((b) => { g.nomor += 1; const l = { id: `u-${g.nomor}`, file_name: b.name }; g.tersimpan.push(l); return l; }) } };
    };
    return g;
  };
  const ids = (badan) => [...badan.lampiran_ids].sort();
  const berkas = [{ name: 'a.pdf', size: 1 }];

  it('mengirim semua id yang tampil, termasuk yang baru diunggah; tanpa lampiran berupa larik kosong', async () => {
    const kosong = kontrak();
    await kirim(kosong.s, keadaanKelas('o1'), { terbitkan: true });
    assert.deepEqual(kosong.badan, [{ lampiran_ids: [] }]);
    const g = kontrak(['l-a']);
    const k = await kirim(g.s, keadaanKelas('o1', 't-1'), { berkas, terlihat: ['l-a'], terbitkan: true });
    assert.deepEqual(ids(g.badan[0]), ['l-a', 'u-1']);
    assert.equal(k.status, 'PUBLISHED');
  });

  it('tab lain menambah lampiran: tetap draf, rincian dibaca sekali, tidak diulang sendiri; tekan lagi membawa yang baru', async () => {
    const g = kontrak();
    g.sebelumTerbit = () => g.tersimpan.push({ id: 'x-1', file_name: 'lain.pdf' });
    const k = await kirim(g.s, keadaanKelas('o1'), { berkas, terbitkan: true });
    assert.deepEqual(g.s.nama(), ['buat', 'unggah', 'terbit', 'rincian']);
    assert.deepEqual([k.selesai, k.status, k.tertinggal.map((l) => l.id)], [false, 'DRAFT', ['x-1']]);
    assert.match(ringkasKelas(k), /^Belum terbit\. Tugas tersimpan sebagai draf\. Lampiran tugas ini berubah di tempat lain.*lain\.pdf.*Coba terbitkan lagi/);
    assert.doesNotMatch(k.galat, /\banda\b/i);
    const k2 = await kirim(g.s, k, { berkas, terbitkan: true });
    assert.deepEqual(ids(g.badan[1]), ['u-1', 'x-1']);
    assert.deepEqual([k2.selesai, k2.status], [true, 'PUBLISHED']);
  });

  it('lampiran yang tampil sudah dihapus di tempat lain: daftar terbaru dikembalikan, tekan lagi membawa yang tersisa', async () => {
    const g = kontrak(['l-a']);
    const k = await kirim(g.s, keadaanKelas('o1', 't-1'), { terlihat: ['l-a', 'l-b'], terbitkan: true });
    assert.deepEqual([k.status, k.dibaca], ['DRAFT', ['l-a']]);
    assert.match(k.galat, /sudah dihapus/);
    const k2 = await kirim(g.s, k, { terlihat: ['l-a'], terbitkan: true });
    assert.deepEqual(ids(g.badan[1]), ['l-a']);
    assert.equal(k2.status, 'PUBLISHED');
  });

  it('lampiran berkas pilihan dihapus di tempat lain: ditandai belum diunggah, tekan lagi mengunggahnya', async () => {
    const g = kontrak();
    g.sebelumTerbit = () => g.tersimpan.splice(0);
    const k = await kirim(g.s, keadaanKelas('o1'), { berkas, terbitkan: true });
    assert.deepEqual([k.status, Object.keys(k.asal)], ['DRAFT', []]);
    assert.match(k.galat, /akan diunggah lagi/);
    const k2 = await kirim(g.s, k, { berkas, terbitkan: true });
    assert.deepEqual(ids(g.badan[1]), ['u-2']);
    assert.equal(k2.status, 'PUBLISHED');
  });

  it('dihapus di tempat lain sebelum ulang: diunggah lagi tanpa membawa id lama', async () => {
    const g = kontrak();
    g.sebelumTerbit = () => g.tersimpan.push({ id: 'x-1', file_name: 'lain.pdf' });
    const k = await kirim(g.s, keadaanKelas('o1'), { berkas, terbitkan: true });
    g.tersimpan.splice(0, 1);
    const k2 = await kirim(g.s, k, { berkas, terbitkan: true });
    assert.deepEqual(ids(g.badan[1]), ['u-2', 'x-1']);
    assert.equal(k2.status, 'PUBLISHED');
  });

  it('rincian gagal dibaca sesudah ditolak: tetap dinyatakan belum terbit, ulang memuat dan menampilkan dulu', async () => {
    const g = kontrak();
    g.sebelumTerbit = () => { g.tersimpan.push({ id: 'x-1', file_name: 'lain.pdf' }); g.gagalBaca = new Error('putus'); };
    const k = await kirim(g.s, keadaanKelas('o1'), { terbitkan: true });
    assert.match(ringkasKelas(k), /^Belum terbit\..*berubah di tempat lain/);
    const k2 = await kirim(g.s, k, { terbitkan: true });
    assert.deepEqual([k2.status, k2.tertinggal.map((l) => l.id), g.badan.length], ['DRAFT', ['x-1'], 1]);
  });

  it('beberapa kelas: satu kelas ditolak tidak menghentikan kelas lain', async () => {
    const g = kontrak();
    g.sebelumTerbit = () => g.tersimpan.push({ id: 'x-1', file_name: 'lain.pdf' });
    const hasil = await kirimSemua([keadaanKelas('o1'), keadaanKelas('o2')], async (k) => {
      if (k.offeringId === 'o2') g.tersimpan = [];
      return kirim(g.s, k, { terbitkan: true });
    });
    assert.deepEqual(hasil.map((k) => k.status), ['DRAFT', 'PUBLISHED']);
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

  it('terbit mengirim lampiran_ids sebagai badan', async () => {
    const badan = [];
    const api = buatApiPenilaian({ post: async (u, d) => { badan.push([u, d]); return { data: {} }; } });
    await api.terbitkanTugas('t', { lampiran_ids: ['l'] });
    assert.deepEqual(badan, [['/api/v1/guru/tugas-mapel/t/publish', { lampiran_ids: ['l'] }]]);
  });
});

describe('hasil kirim yang belum pasti', () => {
  const kelas = (tahap, jenisGalat, galat = 'Coba lagi.') => ({ ...keadaanKelas('o-1', 't-1'), status: 'DRAFT', tahap, jenisGalat, galat });

  for (const jenis of ['jaringan', 'server']) {
    it(`${jenis}: tidak menyatakan pasti gagal`, () => {
      assert.equal(ringkasKelas(kelas('terbit', jenis)), 'Belum pasti sudah terbit. Coba lagi.');
      assert.equal(ringkasKelas(kelas('unggah', jenis)), 'Lampiran belum pasti terunggah. Tugas tersimpan sebagai draf. Coba lagi.');
      assert.equal(ringkasKelas({ ...kelas('simpan', jenis), id: null }), 'Belum pasti tersimpan. Coba lagi.');
    });
  }

  // Jawaban terbit hilang: selama rincian belum terbaca, tugas itu tidak diketahui sudah terbit atau belum.
  for (const [nama, bacaan] of [['jaringan putus', new Error('putus')], ['batas permintaan', galat(429)], ['server galat', galat(500)]]) {
    it(`jawaban terbit hilang lalu rincian gagal dibaca (${nama}): tetap belum pasti terbit sampai terbaca`, async () => {
      const s = server({ gagal: { terbit: new Error('putus') } });
      const k = await kirim(s, keadaanKelas('o1'), { terbitkan: true });
      assert.match(ringkasKelas(k), /^Belum pasti sudah terbit\./);
      s.api.rincianTugas = async () => { throw bacaan; };
      const k2 = await kirim(s, k, { terbitkan: true });
      assert.match(ringkasKelas(k2), /^Belum pasti sudah terbit\./);
      const k3 = await kirim(s, k2, { terbitkan: true });
      assert.match(ringkasKelas(k3), /^Belum pasti sudah terbit\./);
      s.api.rincianTugas = async () => ({ status: 'PUBLISHED', lampiran: [] });
      const k4 = await kirim(s, k3, { terbitkan: true });
      assert.equal(ringkasKelas(k4), 'Terbit.');
    });
  }

  it('sesudah rincian terbaca masih draf, kegagalan berikutnya tidak lagi disebut belum pasti terbit', async () => {
    const s = server({ gagal: { terbit: new Error('putus') } });
    const k = await kirim(s, keadaanKelas('o1'), { terbitkan: true });
    s.api.ubahTugas = async () => { throw galat(400, { msg: 'Judul ditolak' }); };
    const k2 = await kirim(s, k, { terbitkan: true });
    assert.equal(ringkasKelas(k2), 'Gagal menyimpan. Judul ditolak');
  });

  it('ditolak server: tetap dinyatakan gagal', () => {
    assert.match(ringkasKelas(kelas('terbit', 'ditolak')), /^Belum terbit\. Tugas tersimpan sebagai draf\./);
    assert.match(ringkasKelas(kelas('unggah', 'ditolak')), /^Lampiran gagal diunggah\./);
    assert.match(ringkasKelas({ ...kelas('simpan', 'sibuk'), id: null }), /^Gagal menyimpan\./);
  });
});
