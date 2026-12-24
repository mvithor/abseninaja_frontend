// Aturan sambung kembali kelas yang terputus (operasional.MD 28.5): apa yang ditampilkan sebelum guru setuju, kapan
// permintaan yang sama boleh dikirim ulang, dan kapan persetujuan harus diminta lagi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import {
  jedaBisaBatal, kelasTerputus, klasifikasiGalatSambung, opsiSambungan, prosesSambung, ringkasSambungan, tindakanGalat,
  teksGalatBaca,
} from './sambungan.js';
import { CONTOH_SAMBUNGAN } from './contohKontrak.js';

const PENANDA = 'k1:7f3a9c0e5b2d4f6a8c1e3b5d7f9a0c2e';
const galat = (status, kode, headers = {}, msg = 'pesan server') => Object.assign(new Error('x'), {
  isAxiosError: true, response: { status, headers, data: { msg, ...(kode ? { kode } : {}) } },
});
const putus = () => Object.assign(new Error('Network Error'), { isAxiosError: true, code: 'ERR_NETWORK' });
const BERHASIL = {
  msg: 'Kelas tersambung kembali', tersambung: true, murid: { ditambah: 1, diubah: 0, keluar: 0 }, peringatan: [],
};

/** Jalankan prosesSambung dengan jawaban berurutan; mencatat kiriman dan lama setiap jeda. */
function jalankan(jawaban, opsi = {}) {
  const kiriman = [];
  const jeda = [];
  const tunggu = [];
  const hasil = prosesSambung({
    penanda: PENANDA,
    kirim: async (badan) => {
      kiriman.push(badan);
      const ini = jawaban[Math.min(kiriman.length - 1, jawaban.length - 1)];
      if (ini instanceof Error) throw ini;
      return ini;
    },
    jeda: async (detik) => { jeda.push(detik); await opsi.saatJeda?.(jeda.length); },
    onTunggu: (t) => tunggu.push(t),
    signal: opsi.signal,
    masihSah: opsi.masihSah,
    percobaan: opsi.percobaan,
  });
  return {
    hasil, kiriman, jeda, tunggu,
  };
}

test('kelas terputus hanya bila lepas_pada terisi', () => {
  assert.equal(kelasTerputus({ sambungan: { lepas_pada: '2027-01-10T06:00:00+07:00' } }), true);
  assert.equal(kelasTerputus({ sambungan: { lepas_pada: null } }), false);
  assert.equal(kelasTerputus({ sambungan: null }), false);
  assert.equal(kelasTerputus({}), false, 'backend lama');
});

test('persetujuan dikirim sekali dengan penanda yang ditampilkan dan setuju true', async () => {
  const j = jalankan([BERHASIL]);
  assert.deepEqual(await j.hasil, { jenis: 'berhasil', jawaban: BERHASIL });
  assert.deepEqual(j.kiriman, [{ penanda: PENANDA, setuju: true }]);
  assert.deepEqual(j.jeda, []);
});

test('berhasil hanya bila jawaban 200 menyatakan tersambung', async () => {
  for (const aneh of ['<!doctype html>', {}, { tersambung: false }, undefined]) {
    assert.equal((await jalankan([aneh]).hasil).jenis, 'tidakPasti', String(JSON.stringify(aneh)));
  }
});

test('SAMBUNGAN_SIBUK dan 429: menunggu Retry-After lalu berhenti; tidak dikirim ulang sendiri', async () => {
  for (const [error, jenis] of [
    [galat(409, 'SAMBUNGAN_SIBUK', { 'retry-after': '7' }), 'sibuk'],
    [galat(429, 'TERLALU_BANYAK_PERMINTAAN', { 'retry-after': '7' }), 'penuh'],
  ]) {
    const j = jalankan([error, BERHASIL]);
    assert.deepEqual(await j.hasil, { jenis, error });
    assert.equal(j.kiriman.length, 1, jenis);
    assert.deepEqual(j.jeda, [7]);
    assert.deepEqual(j.tunggu, [{ alasan: jenis, detik: 7 }]);
  }
});

test('tanpa Retry-After yang berupa bilangan: 5 detik pada percobaan pertama, 15 detik sesudahnya (28.1)', async () => {
  for (const [percobaan, detik] of [[undefined, 5], [1, 5], [2, 15], [9, 15]]) {
    for (const headers of [{}, { 'retry-after': 'nanti' }]) {
      const j = jalankan([galat(409, 'SAMBUNGAN_SIBUK', headers)], { percobaan });
      await j.hasil;
      assert.deepEqual(j.jeda, [detik], `percobaan ${percobaan}`);
    }
  }
});

test('coba lagi sesudah SAMBUNGAN_SIBUK mengirim badan yang sama', async () => {
  const pertama = jalankan([galat(409, 'SAMBUNGAN_SIBUK', { 'retry-after': '5' })]);
  await pertama.hasil;
  const kedua = jalankan([BERHASIL], { percobaan: 2 });
  assert.equal((await kedua.hasil).jenis, 'berhasil');
  assert.deepEqual(kedua.kiriman, pertama.kiriman);
});

test('jeda yang dibatalkan: persetujuan dinyatakan batal', async () => {
  for (const error of [galat(409, 'SAMBUNGAN_SIBUK'), galat(429, 'TERLALU_BANYAK_PERMINTAAN')]) {
    const pembatal = new AbortController();
    const j = jalankan([error, BERHASIL], { signal: pembatal.signal, saatJeda: () => pembatal.abort() });
    assert.equal((await j.hasil).jenis, 'dibatalkan');
    assert.equal(j.kiriman.length, 1);
  }
});

test('SINKRON_BERJALAN: menunggu lalu minta persetujuan lagi, POST tidak diulang', async () => {
  const j = jalankan([galat(409, 'SINKRON_BERJALAN', { 'retry-after': '10' }), BERHASIL]);
  assert.equal((await j.hasil).jenis, 'berjalan');
  assert.equal(j.kiriman.length, 1);
  assert.deepEqual(j.jeda, [10]);
  assert.deepEqual(j.tunggu, [{ alasan: 'berjalan', detik: 10 }]);
});

test('SINKRON_BERJALAN yang ditunggu dapat dibatalkan', async () => {
  const pembatal = new AbortController();
  const j = jalankan([galat(409, 'SINKRON_BERJALAN')], { signal: pembatal.signal, saatJeda: () => pembatal.abort() });
  assert.equal((await j.hasil).jenis, 'dibatalkan');
  assert.equal(j.kiriman.length, 1);
});

test('galat lain tidak pernah diulang otomatis', async () => {
  const kasus = [
    [galat(409, 'SAMBUNGAN_BERUBAH'), 'berubah'],
    [galat(409, 'KELAS_LEPAS'), 'lepas'],
    [galat(422, 'ISIAN_TIDAK_SAH'), 'isian'],
    [galat(403), 'ditolak'],
    [galat(404), 'hilang'],
    [galat(409, 'KELAS_MANUAL'), 'lain'],
    [galat(409), 'lain'],
    // Menurut tabel 28.5.1, 500 pada POST sambungan tidak menulis apa pun.
    [galat(500), 'galatServer'],
    [galat(503), 'tidakPasti'],
    [galat(504), 'tidakPasti'],
    [putus(), 'tidakPasti'],
  ];
  for (const [error, jenis] of kasus) {
    const j = jalankan([error, BERHASIL]);
    const hasil = await j.hasil;
    assert.equal(hasil.jenis, jenis, `${error.response?.status} ${error.response?.data?.kode}`);
    assert.equal(hasil.error, error);
    assert.equal(j.kiriman.length, 1);
    assert.equal(klasifikasiGalatSambung(error), jenis);
  }
});

test('akun berganti: jawaban diabaikan dan tidak ada kiriman lanjutan', async () => {
  let sah = true;
  const j = jalankan([galat(409, 'SAMBUNGAN_SIBUK'), BERHASIL], { masihSah: () => sah, saatJeda: () => { sah = false; } });
  assert.equal((await j.hasil).jenis, 'diabaikan');
  assert.equal(j.kiriman.length, 1);

  let sah2 = true;
  const hasil = await prosesSambung({
    penanda: PENANDA, kirim: async () => { sah2 = false; return BERHASIL; }, masihSah: () => sah2,
  });
  assert.deepEqual(hasil, { jenis: 'diabaikan' });
});

test('jeda yang bisa dibatalkan selesai segera saat dibatalkan', async () => {
  const pembatal = new AbortController();
  const janji = jedaBisaBatal(3600, pembatal.signal);
  pembatal.abort();
  await janji;
  await jedaBisaBatal(3600, pembatal.signal);
});

const PRATINJAU = {
  bisa_disambung: true,
  tersambung: false,
  penanda: PENANDA,
  perbedaan: {
    identitas: [{ kolom: 'nama_kelas', lad: '7A', absenin: 'VII A' }],
    murid: {
      ditambah: 1,
      diubah: 2,
      keluar: 1,
      daftar: [
        { jenis: 'ditambah', siswa_id: null, nama: 'Citra', nis: '3' },
        { jenis: 'diubah', siswa_id: 1, nama: 'Ahmad F', nis: '1', nama_lama: 'Ahmad', nis_lama: '9' },
        { jenis: 'diubah', siswa_id: 2, kembali: true },
        { jenis: 'keluar', siswa_id: 3 },
      ],
    },
    kehadiran: { diubah: 4, diisi: 12 },
    sumber_berubah: false,
  },
};
const SISWA = [{ id: 1, nama: 'Ahmad', nis: '9' }, { id: 2, nama: 'Budi', nis: '2' }, { id: 3, nama: 'Dewi', nis: null }];

test('ringkasan perbedaan: identitas, murid dengan nama dari daftar kelas, dan kehadiran', () => {
  const r = ringkasSambungan(PRATINJAU.perbedaan, SISWA);
  assert.deepEqual(r.identitas, [{ kolom: 'nama_kelas', label: 'Nama kelas', lad: '7A', absenin: 'VII A' }]);
  assert.deepEqual(r.murid.jumlah, { ditambah: 1, diubah: 2, keluar: 1 });
  assert.deepEqual(r.murid.baris.map((b) => [b.jenis, b.teks]), [
    ['Ditambah', 'Citra (NISN 3)'],
    ['Diubah', 'Ahmad (NISN 9) menjadi Ahmad F (NISN 1)'],
    ['Kembali', 'Budi (NISN 2)'],
    ['Keluar', 'Dewi'],
  ]);
  assert.equal(r.murid.terpotong, null);
  assert.equal(r.kehadiran.ringkasAngka, '12 isian kehadiran ditambahkan dari Abseninaja dan 4 diganti.');
  assert.equal(r.sumberBerubah, false);
});

test('daftar murid lengkap ditampilkan semuanya, tanpa potongan di web', () => {
  const daftar = Array.from({ length: 240 }, (_, i) => ({ jenis: 'ditambah', siswa_id: null, nama: `M${i}`, nis: null }));
  const r = ringkasSambungan({ ...PRATINJAU.perbedaan, murid: { ditambah: 200, diubah: 30, keluar: 10, daftar } }, []);
  assert.equal(r.murid.baris.length, 240);
  assert.deepEqual(r.murid.tampil.at(-1), { kunci: 239, teks: 'Ditambah: M239' });
  assert.equal(r.murid.terpotong, null);
});

test('daftar murid yang dipotong server: jumlahnya disebut dari hitungan', () => {
  const daftar = Array.from({ length: 100 }, (_, i) => ({ jenis: 'ditambah', siswa_id: null, nama: `M${i}`, nis: null }));
  const r = ringkasSambungan({ ...PRATINJAU.perbedaan, murid: { ditambah: 200, diubah: 30, keluar: 10, daftar } }, []);
  assert.equal(r.murid.baris.length, 100);
  assert.deepEqual(r.murid.jumlah, { ditambah: 200, diubah: 30, keluar: 10 });
  assert.equal(r.murid.terpotong, 'Menampilkan 100 dari 240 perubahan; menyetujui berarti menerapkan semuanya.');
});

test('baris murid yang kembali menampilkan nama dan NIS dari server, juga bila sekaligus berganti', () => {
  const r = ringkasSambungan({
    ...PRATINJAU.perbedaan,
    murid: { ditambah: 0, diubah: 2, keluar: 0, daftar: [
      CONTOH_SAMBUNGAN.perbedaan.murid.daftar[1],
      { jenis: 'diubah', siswa_id: 1, nama: 'Ahmad F', nis: '1', nama_lama: 'Ahmad', nis_lama: '9', kembali: true },
    ] },
  }, SISWA);
  assert.deepEqual(r.murid.tampil.map((b) => b.teks), [
    'Kembali: Dodi Contoh (NISN 0004)', 'Kembali: Ahmad (NISN 9) menjadi Ahmad F (NISN 1)',
  ]);
});

test('sumber berubah tetap dilaporkan walau identitas dan murid kosong; bidang yang belum ada tidak merusak', () => {
  const r = ringkasSambungan({
    identitas: [], murid: { ditambah: 0, diubah: 0, keluar: 0, daftar: [] }, kehadiran: { diubah: 0, diisi: 0 }, sumber_berubah: true,
  }, []);
  assert.equal(r.sumberBerubah, true);
  const lama = ringkasSambungan({ identitas: [], murid: { ditambah: 0, diubah: 0, keluar: 0, daftar: [] } }, []);
  assert.equal(lama.sumberBerubah, false);
  assert.equal(lama.kehadiran.kosong, true);
});

test('murid keluar dikenali dari daftar perubahan dan dari tanda keluar kelas; yang kembali dikecualikan', () => {
  const kehadiran = {
    diubah: 0,
    diisi: 0,
    jumlah: { dipertahankan: 3 },
    murid: [{ siswa_id: 1, nama: 'Ahmad' }, { siswa_id: 2, nama: 'Budi' }, { siswa_id: 3, nama: 'Dewi' }],
    pertemuan: [{ pertemuan_id: 1, nomor: 1, tanggal: '2027-01-04', tanggal_baru: null, buatan_guru: true }],
    isian_guru: [0, 1, 2].map((murid) => ({
      murid, pertemuan: 0, jenis: 'dipertahankan', lad: 'H', absenin: null, alasan: 'PERTEMUAN_BUATAN_GURU', dapat_diganti_kelak: false,
    })),
  };
  const r = ringkasSambungan({
    identitas: [],
    murid: { ditambah: 0, diubah: 1, keluar: 1, daftar: [{ jenis: 'diubah', siswa_id: 2, kembali: true }, { jenis: 'keluar', siswa_id: 3 }] },
    kehadiran,
  }, [{ id: 1, nama: 'Ahmad', keluar_pada: '2027-01-02' }, { id: 2, nama: 'Budi', keluar_pada: '2027-01-02' }, { id: 3, nama: 'Dewi', keluar_pada: null }]);
  const ditandai = r.kehadiran.kelompok[0].baris.map((b) => /murid keluar/.test(b.teks));
  assert.deepEqual(ditandai, [true, false, true]);
});

test('jenis perubahan murid yang belum dikenal tidak disebut diubah; baris rusak dilewati', () => {
  const r = ringkasSambungan({
    identitas: [null],
    murid: { ditambah: 0, diubah: 1, keluar: 0, daftar: [null, { jenis: 'jenis_baru', siswa_id: 1, nama: 'Ahmad', nis: '9' }] },
    kehadiran: { diubah: 0, diisi: 0 },
  }, SISWA);
  assert.deepEqual(r.identitas, []);
  assert.deepEqual(r.murid.baris.map((b) => [b.jenis, b.teks]), [['Akan berubah saat disetujui', 'Ahmad (NISN 9)']]);
});

test('pratinjau selalu dibaca ulang saat kelas dibuka, tanpa ulang otomatis, per akun dan kelas', async () => {
  let dibaca = 0;
  const opsi = opsiSambungan({ userId: 7, kelasId: '31', baca: async (id) => { dibaca += 1; assert.equal(id, '31'); return PRATINJAU; } });
  assert.deepEqual(opsi.queryKey, ['lad', 'sambungan', 7, '31']);
  assert.equal(opsi.retry, false);
  assert.equal(opsi.gcTime, 0);
  assert.equal(opsi.refetchOnMount, 'always');
  assert.equal(opsi.refetchOnWindowFocus, false);
  assert.equal(opsi.networkMode, 'always');
  const qc = new QueryClient();
  await qc.fetchQuery(opsi);
  assert.equal(dibaca, 1);
  qc.clear();
});

test('tindakan menurut tabel jawaban 28.5.1: daftar kelas, layanan disembunyikan, atau bukan sambungan', () => {
  assert.equal(tindakanGalat(galat(404, undefined, {}, 'Kelas tidak ditemukan')), 'kelasHilang');
  assert.equal(tindakanGalat(galat(404, 'TIDAK_DITEMUKAN')), 'tanpaLayanan');
  assert.equal(tindakanGalat(galat(409, 'KELAS_MANUAL')), 'bukanSambungan');
  assert.equal(tindakanGalat(galat(409, undefined, {}, 'Kelas kasus tidak dapat diubah')), 'bukanSambungan');
  for (const error of [
    // Rute yang tidak ada atau halaman perantara bukan bukti kelasnya hilang.
    galat(404, undefined, {}, 'Endpoint not found'), galat(404, undefined, {}, null), galat(404, 'KODE_LAIN'),
    galat(409, 'KELAS_LEPAS'), galat(409, 'SAMBUNGAN_BERUBAH'), galat(403), galat(400), galat(500), putus(), undefined,
  ]) assert.equal(tindakanGalat(error), null, `${error?.response?.status} ${error?.response?.data?.msg}`);
});

test('galat baca pratinjau memakai kalimat yang dapat dipahami', () => {
  assert.match(teksGalatBaca(putus()), /Tidak dapat terhubung/);
  assert.match(teksGalatBaca(galat(404, 'TIDAK_DITEMUKAN', {}, 'Sinkron Abseninaja belum tersedia')), /belum tersedia/);
  assert.equal(teksGalatBaca(galat(403, undefined, {}, 'Akses ditolak')), 'Akses ditolak.');
  assert.match(teksGalatBaca(galat(500, undefined, {}, 'Internal Server Error')), /Server belum dapat/);
});

test('baris perubahan ber-jenis baru mencegah penilaian tanpa perbedaan', () => {
  const kehadiran = CONTOH_SAMBUNGAN.perbedaan.kehadiran;
  const perbedaan = {
    ...CONTOH_SAMBUNGAN.perbedaan,
    identitas: [],
    sumber_berubah: false,
    murid: { ditambah: 0, diubah: 0, keluar: 0, daftar: [] },
    kehadiran: {
      ...kehadiran,
      jumlah: Object.fromEntries(Object.keys(kehadiran.jumlah).map((k) => [k, 0])),
      isian_guru: [],
      murid: kehadiran.murid.slice(0, 1),
      pertemuan: kehadiran.pertemuan.slice(0, 1).map((p) => ({ ...p, tanggal_baru: null, buatan_guru: false })),
      perubahan: [{ murid: 0, pertemuan: 0, jenis: 'jenis_baru', lad: 'H', absenin: 'A' }],
    },
  };
  const ringkas = ringkasSambungan(perbedaan);
  assert.equal(ringkas.tanpaPerbedaan, false);
  assert.equal(ringkas.kehadiran.lain.baris.length, 1);
  const kosong = ringkasSambungan({ ...perbedaan, kehadiran: { ...perbedaan.kehadiran, perubahan: [] } });
  assert.equal(kosong.tanpaPerbedaan, true);
});
