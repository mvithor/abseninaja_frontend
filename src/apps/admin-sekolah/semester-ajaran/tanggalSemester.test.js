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
import { bacaTanggal, keteranganTanggal, rencanaSimpanTanggal, serverTanpaTanggal } from './tanggalSemester.js';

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
