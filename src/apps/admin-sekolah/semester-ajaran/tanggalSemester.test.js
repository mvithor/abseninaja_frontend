import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  bangunPayloadSemester,
  buatPermintaanTambahSemester,
  buatPermintaanTambahSemesterNonaktif,
  buatPermintaanTambahSemesterUlang,
  buatPermintaanUbahSemester,
  buatPermintaanUbahSemesterUlang,
  KEADAAN_AWAL_FORM_TAMBAH_SEMESTER,
  KEADAAN_AWAL_KONFIRMASI_SEMESTER,
  reducerKonfirmasiSemester,
} from './aktivasiSemester.js';
import { isiAwalFormEditSemester } from './Edit/formEditSemester.js';
import {
  bacaTanggal,
  formatRentangTanggal,
  jumlahMingguSemester,
  keteranganTanggal,
  PENANDA_TANGGAL_TIDAK_SAH,
  PESAN_TANGGAL_TIDAK_SAH,
  rencanaSimpanTanggal,
  ringkasanKonfirmasiTanggal,
  serverTanpaTanggal,
} from './tanggalSemester.js';

const ISIAN = Object.freeze({ tahun_ajaran_id: 'ta-1', semester: 'ganjil', is_aktif: 'false', is_locked: 'false' });
const BERTANGGAL = Object.freeze({ ...ISIAN, tanggal_mulai: '2026-07-13', tanggal_selesai: '2026-12-19' });
const KOSONG = Object.freeze({ ...ISIAN, tanggal_mulai: '', tanggal_selesai: '' });
const TERSIMPAN = Object.freeze({ mulai: '2026-07-13', selesai: '2026-12-19' });
const pasangan = (data) => [data.tanggal_mulai, data.tanggal_selesai];
const tanpaKunci = (data) => !Object.hasOwn(data, 'tanggal_mulai') && !Object.hasOwn(data, 'tanggal_selesai');

describe('W9-1 butir 1: isian tanggal pada keadaan awal dan isi awal form ubah', () => {
  it('form tambah mulai dengan dua tanggal kosong', () => {
    assert.equal(KEADAAN_AWAL_FORM_TAMBAH_SEMESTER.tanggal_mulai, '');
    assert.equal(KEADAAN_AWAL_FORM_TAMBAH_SEMESTER.tanggal_selesai, '');
  });
  it('form ubah terisi dari GET /:id; null dan server lama menjadi kosong', () => {
    const isi = (detail) => pasangan(isiAwalFormEditSemester(detail).semesterData);
    assert.deepEqual(isi({ tanggal_mulai: '2026-07-13', tanggal_selesai: '2026-12-19' }), ['2026-07-13', '2026-12-19']);
    assert.deepEqual(isi({ tanggal_mulai: null, tanggal_selesai: null }), ['', '']);
    assert.deepEqual(isi({}), ['', '']);
  });
});

describe('W9-1 butir 2: tanggal ikut di setiap pembangun badan, selalu berpasangan', () => {
  const AKTIF = { ...BERTANGGAL, is_aktif: 'true' };
  const dialog = (payload) => reducerKonfirmasiSemester(KEADAAN_AWAL_KONFIRMASI_SEMESTER, { type: 'BUTUH_KONFIRMASI', payload });

  it('POST, PUT, kirim ulang tanpa offering, dan kirim ulang nonaktif membawa tanggal', () => {
    const tambah = buatPermintaanTambahSemester(AKTIF);
    const ubah = buatPermintaanUbahSemester('s1', AKTIF);
    const semua = [
      tambah.data,
      ubah.data,
      buatPermintaanTambahSemesterUlang(dialog(tambah.data)).data,
      buatPermintaanUbahSemesterUlang('s1', dialog(ubah.data)).data,
      buatPermintaanTambahSemesterNonaktif(dialog(tambah.data)).data,
    ];
    for (const data of semua) assert.deepEqual(pasangan(data), ['2026-07-13', '2026-12-19']);
  });

  it('kosong atau hanya satu: kedua kunci tidak dikirim', () => {
    assert.ok(tanpaKunci(bangunPayloadSemester(ISIAN)));
    assert.ok(tanpaKunci(bangunPayloadSemester(KOSONG)));
    assert.ok(tanpaKunci(bangunPayloadSemester({ ...KOSONG, tanggal_mulai: '2026-07-13' })));
    assert.ok(tanpaKunci(bangunPayloadSemester({ ...KOSONG, tanggal_selesai: '2026-12-19' })));
    assert.ok(tanpaKunci(bangunPayloadSemester({ ...ISIAN, tanggal_mulai: null, tanggal_selesai: null })));
  });

  it('bacaTanggal hanya menerima tanggal kalender nyata YYYY-MM-DD', () => {
    assert.deepEqual(bacaTanggal('2028-02-29'), { tahun: 2028, bulan: 2, hari: 29 });
    for (const salah of ['2026-02-29', '2026-13-01', '2026-1-01', '202666-01-01', '19-12-2026', '', null, undefined]) {
      assert.equal(bacaTanggal(salah), null, String(salah));
    }
  });

  it('hanya satu terisi, urutan terbalik, atau sama: ditahan dengan pesan', () => {
    const tahan = (isian) => rencanaSimpanTanggal(isian).galat;
    assert.match(tahan({ ...KOSONG, tanggal_mulai: '2026-07-13' }), /berpasangan/);
    assert.match(tahan({ ...KOSONG, tanggal_selesai: '2026-07-13' }), /berpasangan/);
    assert.match(tahan({ ...KOSONG, tanggal_mulai: '2026-07-13', tanggal_selesai: '2026-07-13' }), /sesudah tanggal mulai/);
    assert.match(tahan({ ...KOSONG, tanggal_mulai: '2026-12-19', tanggal_selesai: '2026-07-13' }), /sesudah tanggal mulai/);
    assert.match(tahan({ ...KOSONG, tanggal_mulai: '202666-07-13', tanggal_selesai: '202666-12-19' }), /tidak sah/);
    assert.equal(tahan(BERTANGGAL), '');
    assert.equal(tahan(KOSONG), '');
  });

  it('tanggal tersimpan yang dikosongkan: ditahan dan dijelaskan, tidak dikirim', () => {
    const hasil = rencanaSimpanTanggal(KOSONG, { tersimpan: TERSIMPAN });
    assert.match(hasil.galat, /belum dapat dikosongkan/);
    assert.match(hasil.galat, /13 Juli – 19 Desember 2026/);
    assert.equal(hasil.isian, null);
  });

  it('tanggal yang tidak diubah tidak dikirim; yang berubah dikirim berpasangan', () => {
    const tetap = rencanaSimpanTanggal(BERTANGGAL, { tersimpan: TERSIMPAN });
    assert.ok(tanpaKunci(bangunPayloadSemester(tetap.isian)));
    const ubah = rencanaSimpanTanggal({ ...BERTANGGAL, tanggal_selesai: '2026-12-24' }, { tersimpan: TERSIMPAN });
    assert.deepEqual(pasangan(bangunPayloadSemester(ubah.isian)), ['2026-07-13', '2026-12-24']);
  });
});

describe('W9-1 butir 3: tanggal wajib saat membuat semester aktif atau mengaktifkan', () => {
  const AKTIF = { ...KOSONG, is_aktif: 'true' };

  it('tambah aktif atau mengaktifkan semester belum bertanggal: ditahan', () => {
    assert.match(rencanaSimpanTanggal(AKTIF).galat, /wajib diisi/);
    assert.match(rencanaSimpanTanggal({ ...AKTIF, is_aktif: true }, { sudahAktif: false }).galat, /wajib diisi/);
  });

  it('nonaktif, sudah aktif, dan sudah bertanggal: tidak ditahan', () => {
    assert.equal(rencanaSimpanTanggal(KOSONG).galat, '');
    assert.equal(rencanaSimpanTanggal(AKTIF, { sudahAktif: true }).galat, '');
    assert.equal(rencanaSimpanTanggal({ ...BERTANGGAL, is_aktif: 'true' }, { tersimpan: TERSIMPAN }).galat, '');
  });

  it('server lama (detail tanpa bidang tanggal) tidak ditahan, agar aktivasi tetap berjalan seperti sebelumnya', () => {
    assert.equal(serverTanpaTanggal({ id: 's1' }), true);
    assert.equal(serverTanpaTanggal({ tanggal_mulai: null, tanggal_selesai: null }), false);
    assert.equal(rencanaSimpanTanggal(AKTIF, { serverLama: true }).galat, '');
  });

  it('semester tersimpan terkunci: diarahkan membuka kunci lebih dulu', () => {
    assert.match(rencanaSimpanTanggal(AKTIF, { terkunciTersimpan: true }).galat, /Buka kunci/);
    assert.equal(rencanaSimpanTanggal(KOSONG, { terkunciTersimpan: true }).galat, '');
  });

  it('keterangan menyebut wajib saat akan mengaktifkan, dan mengajak melengkapi pada semester aktif tanpa tanggal', () => {
    assert.match(keteranganTanggal({ aktif: true }), /Wajib diisi/);
    assert.match(keteranganTanggal({ aktif: true, sudahAktif: true }), /belum bertanggal/);
    assert.doesNotMatch(keteranganTanggal({ aktif: false }), /Wajib|belum bertanggal/);
  });
});

// tanggal ke-`hari` rentang yang mulai 2026-01-01 (hari pertama = 1), dihitung tanpa zona waktu perangkat
const selesaiSesudah = (hari) => new Date(Date.UTC(2026, 0, hari)).toISOString().slice(0, 10);

describe('W9-1 butir 4: lama semester dan konfirmasinya', () => {
  it('minggu = hari kalender termasuk kedua ujung dibagi 7, dibulatkan ke terdekat; batas 14 dan 30', () => {
    for (const [hari, minggu, janggal] of [
      [94, 13, true], [95, 14, false], [98, 14, false], [101, 14, false], [102, 15, false],
      [206, 29, false], [207, 30, false], [213, 30, false], [214, 31, true],
    ]) {
      const ringkas = ringkasanKonfirmasiTanggal('2026-01-01', selesaiSesudah(hari));
      assert.equal(ringkas.minggu, minggu, `${hari} hari`);
      assert.equal(ringkas.janggal, janggal, `${hari} hari`);
      assert.equal(Boolean(ringkas.peringatan), janggal, `${hari} hari`);
    }
  });

  it('peringatan menyebut arah janggalnya', () => {
    assert.match(ringkasanKonfirmasiTanggal('2026-01-01', selesaiSesudah(30)).peringatan, /kurang dari 14 minggu/);
    assert.match(ringkasanKonfirmasiTanggal('2026-01-01', selesaiSesudah(300)).peringatan, /lebih dari 30 minggu/);
  });

  it('sama di Asia/Jakarta, Asia/Jayapura, dan America/Los_Angeles (termasuk pergantian jam musim)', () => {
    const asal = process.env.TZ;
    const selisih = new Set();
    try {
      for (const zona of ['Asia/Jakarta', 'Asia/Jayapura', 'America/Los_Angeles']) {
        process.env.TZ = zona;
        selisih.add(new Date(2026, 0, 1).getTimezoneOffset());
        assert.equal(
          ringkasanKonfirmasiTanggal('2026-07-13', '2026-12-19').pesan,
          'Semester berlangsung 23 minggu (13 Juli – 19 Desember 2026). Benar?',
          zona,
        );
        assert.equal(jumlahMingguSemester('2026-03-01', '2026-06-06'), 14, `${zona}: 98 hari lewat 8 Maret`);
        assert.equal(formatRentangTanggal('2026-01-01', '2026-12-31'), '1 Januari – 31 Desember 2026', zona);
        assert.deepEqual(bacaTanggal('2026-03-08'), { tahun: 2026, bulan: 3, hari: 8 }, zona);
      }
    } finally {
      if (asal === undefined) delete process.env.TZ;
      else process.env.TZ = asal;
    }
    assert.equal(selisih.size, 3, 'zona waktu uji benar-benar berganti');
  });

  it('beda tahun menulis kedua tahun', () => {
    assert.equal(formatRentangTanggal('2026-12-28', '2027-06-19'), '28 Desember 2026 – 19 Juni 2027');
  });

  it('konfirmasi hanya untuk tanggal baru atau berubah', () => {
    assert.equal(rencanaSimpanTanggal(KOSONG).konfirmasi, null);
    assert.equal(rencanaSimpanTanggal(BERTANGGAL, { tersimpan: TERSIMPAN }).konfirmasi, null);
    assert.equal(rencanaSimpanTanggal(BERTANGGAL).konfirmasi.minggu, 23);
    const geser = { ...BERTANGGAL, tanggal_mulai: '2026-07-14' };
    assert.ok(rencanaSimpanTanggal(geser, { tersimpan: TERSIMPAN }).konfirmasi);
  });
});

describe('tanggal tidak sah yang tampak di layar menahan simpan (pengganti validity.badInput)', () => {
  const X = PENANDA_TANGGAL_TIDAK_SAH;
  const nonaktif = (mulai, selesai) => ({ ...ISIAN, is_aktif: 'false', tanggal_mulai: mulai, tanggal_selesai: selesai });
  const aktif = (mulai, selesai) => ({ ...ISIAN, is_aktif: 'true', tanggal_mulai: mulai, tanggal_selesai: selesai });

  it('penanda pasti ditolak bacaTanggal', () => {
    assert.equal(bacaTanggal(X), null);
  });

  it('nonaktif: satu kolom tidak sah dan satu kosong ditahan dengan PESAN_TANGGAL_TIDAK_SAH, bukan lolos tanpa tanggal', () => {
    for (const isian of [nonaktif(X, ''), nonaktif('', X)]) {
      const hasil = rencanaSimpanTanggal(isian);
      assert.equal(hasil.galat, PESAN_TANGGAL_TIDAK_SAH, JSON.stringify(pasangan(isian)));
      assert.equal(hasil.isian, null);
      assert.equal(hasil.konfirmasi, null);
    }
  });

  it('nonaktif: kedua kolom tidak sah ditahan', () => {
    assert.equal(rencanaSimpanTanggal(nonaktif(X, X)).galat, PESAN_TANGGAL_TIDAK_SAH);
  });

  it('nonaktif: satu sah dan satu tidak sah ditahan, dengan urutan kolom apa pun', () => {
    assert.equal(rencanaSimpanTanggal(nonaktif('2026-07-13', X)).galat, PESAN_TANGGAL_TIDAK_SAH);
    assert.equal(rencanaSimpanTanggal(nonaktif(X, '2026-12-19')).galat, PESAN_TANGGAL_TIDAK_SAH);
  });

  it('tanggal tersimpan tidak mengubah keputusan: tetap ditahan, tidak dianggap dikosongkan', () => {
    const hasil = rencanaSimpanTanggal(nonaktif(X, ''), { tersimpan: TERSIMPAN });
    assert.equal(hasil.galat, PESAN_TANGGAL_TIDAK_SAH);
  });

  it('semester aktif tidak melonggar: tidak sah tetap ditahan, kosong tetap wajib, berpasangan tetap berlaku', () => {
    assert.equal(rencanaSimpanTanggal(aktif(X, '')).galat, PESAN_TANGGAL_TIDAK_SAH);
    assert.equal(rencanaSimpanTanggal(aktif(X, X)).galat, PESAN_TANGGAL_TIDAK_SAH);
    assert.match(rencanaSimpanTanggal(aktif('', '')).galat, /wajib diisi untuk mengaktifkan/);
    assert.match(rencanaSimpanTanggal(aktif('2026-07-13', '')).galat, /berpasangan/);
  });

  it('kontrol positif: kosong yang sah tetap lolos pada nonaktif dan tanggal sah tidak terpengaruh', () => {
    const lolos = rencanaSimpanTanggal(nonaktif('', ''));
    assert.equal(lolos.galat, '');
    assert.deepEqual(pasangan(lolos.isian), ['', '']);
    const sah = rencanaSimpanTanggal(nonaktif('2026-07-13', '2026-12-19'));
    assert.equal(sah.galat, '');
    assert.deepEqual(pasangan(sah.isian), ['2026-07-13', '2026-12-19']);
    assert.ok(sah.konfirmasi);
    // teks sampah selain penanda tetap lewat jalur lama
    assert.equal(rencanaSimpanTanggal(nonaktif('2026-02-30', '2026-12-19')).galat, PESAN_TANGGAL_TIDAK_SAH);
  });
});
