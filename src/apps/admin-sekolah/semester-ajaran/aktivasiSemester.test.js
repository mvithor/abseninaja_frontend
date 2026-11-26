import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KEADAAN_AWAL_FORM_TAMBAH_SEMESTER,
  KEADAAN_AWAL_KONFIRMASI_SEMESTER,
  KODE_GALAT_SEMESTER,
  PESAN_BAWAAN_TANPA_OFFERING,
  PESAN_SEMESTER_SEDANG_DIPROSES,
  bangunPayloadSemester,
  klasifikasiGalatSemester,
  reducerKonfirmasiSemester,
  siapkanPayloadKonfirmasiUlang,
} from './aktivasiSemester.js';

const galatAxios = (status, data) => {
  const err = new Error(`Request failed with status code ${status}`);
  err.response = { status, data };
  return err;
};

test('KEADAAN_AWAL_FORM_TAMBAH_SEMESTER: bawaan is_aktif adalah "false"', () => {
  assert.equal(KEADAAN_AWAL_FORM_TAMBAH_SEMESTER.is_aktif, 'false');
  assert.equal(KEADAAN_AWAL_FORM_TAMBAH_SEMESTER.is_locked, 'false');
});

test('bangunPayloadSemester: flag konfirmasi_tanpa_offering hanya dikirim sebagai boolean true pada pengiriman ulang aktif', () => {
  const isianAktif = {
    tahun_ajaran_id: 'ta-1',
    semester: 'ganjil',
    is_aktif: 'true',
    is_locked: 'false',
  };

  // Pengiriman biasa: kunci konfirmasi_tanpa_offering TIDAK ada (aman untuk backend lama)
  const normal = bangunPayloadSemester(isianAktif);
  assert.deepEqual(normal, {
    tahun_ajaran_id: 'ta-1',
    semester: 'ganjil',
    is_aktif: true,
    is_locked: false,
  });
  assert.equal(Object.hasOwn(normal, 'konfirmasi_tanpa_offering'), false);

  // Nilai non-boolean tidak boleh mengirim flag
  for (const nilaiSalah of ['true', 1, false, null, undefined]) {
    const hasil = bangunPayloadSemester(isianAktif, { konfirmasiTanpaOffering: nilaiSalah });
    assert.equal(Object.hasOwn(hasil, 'konfirmasi_tanpa_offering'), false);
  }

  // Semester nonaktif tidak pernah mengirim flag walaupun konfirmasiTanpaOffering true
  const nonaktif = bangunPayloadSemester(
    { ...isianAktif, is_aktif: 'false' },
    { konfirmasiTanpaOffering: true },
  );
  assert.equal(Object.hasOwn(nonaktif, 'konfirmasi_tanpa_offering'), false);

  // Pengiriman ulang aktif dengan konfirmasi eksplisit -> boolean JSON true
  const ulang = bangunPayloadSemester(isianAktif, { konfirmasiTanpaOffering: true });
  assert.equal(ulang.konfirmasi_tanpa_offering, true);
  assert.equal(typeof ulang.konfirmasi_tanpa_offering, 'boolean');
});

test('klasifikasiGalatSemester: mengenali 409 SEMESTER_TANPA_OFFERING, 409 SEMESTER_SEDANG_DIPROSES, dan galat lain', () => {
  const tanpaOffering = klasifikasiGalatSemester(
    galatAxios(409, {
      kode: KODE_GALAT_SEMESTER.TANPA_OFFERING,
      msg: 'Semester ini belum memiliki offering mata pelajaran.',
    }),
  );
  assert.deepEqual(tanpaOffering, {
    jenis: 'KONFIRMASI_TANPA_OFFERING',
    status: 409,
    kode: 'SEMESTER_TANPA_OFFERING',
    pesan: 'Semester ini belum memiliki offering mata pelajaran.',
  });

  const tanpaOfferingMessage = klasifikasiGalatSemester(
    galatAxios(409, {
      kode: KODE_GALAT_SEMESTER.TANPA_OFFERING,
      message: 'Pesan dari field message.',
    }),
  );
  assert.equal(tanpaOfferingMessage.pesan, 'Pesan dari field message.');

  const tanpaOfferingBawaan = klasifikasiGalatSemester(
    galatAxios(409, { kode: KODE_GALAT_SEMESTER.TANPA_OFFERING }),
  );
  assert.equal(tanpaOfferingBawaan.pesan, PESAN_BAWAAN_TANPA_OFFERING);
  assert.doesNotMatch(tanpaOfferingBawaan.pesan, /\banda\b/i);

  const sedangDiproses = klasifikasiGalatSemester(
    galatAxios(409, {
      kode: KODE_GALAT_SEMESTER.SEDANG_DIPROSES,
      msg: 'Semester sekolah sedang diproses. Coba lagi sebentar.',
    }),
  );
  assert.deepEqual(sedangDiproses, {
    jenis: 'SEDANG_DIPROSES',
    status: 409,
    kode: 'SEMESTER_SEDANG_DIPROSES',
    pesan: PESAN_SEMESTER_SEDANG_DIPROSES,
  });
  assert.equal(sedangDiproses.pesan, 'Semester sedang diproses, coba lagi sebentar');

  // 409 lain (mis. duplikat semester / backend lama) tetap menjadi GALAT biasa
  const duplikat = klasifikasiGalatSemester(
    galatAxios(409, { msg: 'Semester ganjil untuk tahun ajaran ini sudah ada' }),
  );
  assert.equal(duplikat.jenis, 'GALAT');
  assert.equal(duplikat.pesan, 'Semester ganjil untuk tahun ajaran ini sudah ada');

  // Galat validasi dengan larik errors
  const validasi = klasifikasiGalatSemester(
    galatAxios(400, { errors: ['Semester wajib diisi', 'Tahun ajaran wajib diisi'] }),
  );
  assert.equal(validasi.jenis, 'GALAT');
  assert.equal(validasi.pesan, 'Semester wajib diisi, Tahun ajaran wajib diisi');

  // Galat jaringan tanpa respons memakai pesanBawaan
  const jaringan = klasifikasiGalatSemester(new Error('Network Error'), {
    pesanBawaan: 'Gagal memperbarui data',
  });
  assert.equal(jaringan.jenis, 'GALAT');
  assert.equal(jaringan.status, null);
  assert.equal(jaringan.pesan, 'Gagal memperbarui data');
});

test('reducerKonfirmasiSemester dan siapkanPayloadKonfirmasiUlang: flag hanya untuk satu pengiriman ulang dan hilang saat isian diubah atau ditutup', () => {
  const payloadAwal = bangunPayloadSemester({
    tahun_ajaran_id: 'ta-2',
    semester: 'genap',
    is_aktif: 'true',
    is_locked: 'false',
  });

  // 1. 409 SEMESTER_TANPA_OFFERING membuka dialog konfirmasi dan menyimpan payload bersih tanpa flag
  const terbuka = reducerKonfirmasiSemester(KEADAAN_AWAL_KONFIRMASI_SEMESTER, {
    type: 'BUTUH_KONFIRMASI',
    pesan: 'Semester baru selalu belum memiliki offering.',
    payload: payloadAwal,
  });
  assert.equal(terbuka.terbuka, true);
  assert.equal(terbuka.pesan, 'Semester baru selalu belum memiliki offering.');
  assert.equal(Object.hasOwn(terbuka.payloadTertunda, 'konfirmasi_tanpa_offering'), false);

  // 2. Menyetujui konfirmasi menghasilkan payload pengiriman ulang dengan konfirmasi_tanpa_offering: true
  const payloadUlang = siapkanPayloadKonfirmasiUlang(terbuka);
  assert.deepEqual(payloadUlang, {
    tahun_ajaran_id: 'ta-2',
    semester: 'genap',
    is_aktif: true,
    is_locked: false,
    konfirmasi_tanpa_offering: true,
  });

  // 3. Mengubah isian sesudah dialog terbuka membatalkan konfirmasi sehingga flag tidak terbawa
  const setelahUbah = reducerKonfirmasiSemester(terbuka, { type: 'ISIAN_DIUBAH' });
  assert.deepEqual(setelahUbah, KEADAAN_AWAL_KONFIRMASI_SEMESTER);
  assert.equal(siapkanPayloadKonfirmasiUlang(setelahUbah), null);

  // 4. Menutup dialog atau selesai (sukses/gagal lain) membersihkan keadaan konfirmasi
  const setelahTutup = reducerKonfirmasiSemester(terbuka, { type: 'TUTUP' });
  assert.deepEqual(setelahTutup, KEADAAN_AWAL_KONFIRMASI_SEMESTER);
  assert.equal(siapkanPayloadKonfirmasiUlang(setelahTutup), null);

  const setelahSelesai = reducerKonfirmasiSemester(terbuka, { type: 'SELESAI' });
  assert.deepEqual(setelahSelesai, KEADAAN_AWAL_KONFIRMASI_SEMESTER);
  assert.equal(siapkanPayloadKonfirmasiUlang(setelahSelesai), null);
});
