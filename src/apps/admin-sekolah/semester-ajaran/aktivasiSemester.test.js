import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KEADAAN_AWAL_FORM_TAMBAH_SEMESTER,
  KEADAAN_AWAL_KONFIRMASI_SEMESTER,
  KODE_GALAT_SEMESTER,
  PESAN_BAWAAN_TANPA_OFFERING,
  PESAN_SEMESTER_SEDANG_DIPROSES,
  bangunPayloadSemester,
  buatPermintaanTambahSemester,
  buatPermintaanTambahSemesterUlang,
  buatPermintaanUbahSemester,
  buatPermintaanUbahSemesterUlang,
  klasifikasiGalatSemester,
  reducerKonfirmasiSemester,
  siapkanPayloadKonfirmasiUlang,
  OPSI_MUTASI_SEMESTER,
  PESAN_SEMESTER_HASIL_TIDAK_PASTI,
  kirimSemesterTerkunci,
} from './aktivasiSemester.js';

const galatAxios = (status, data) => {
  const err = new Error(`Request failed with status code ${status}`);
  err.response = { status, data };
  return err;
};

const TEKS_WEB_TANPA_OFFERING = (
  'Semester ini belum memiliki mata pelajaran, sehingga setelah diaktifkan belum ada jadwal atau mata pelajaran yang berjalan. '
  + 'Isi atau salin mata pelajaran lebih dulu, atau tetap aktifkan sekarang.'
);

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

test('klasifikasiGalatSemester: 409 SEMESTER_TANPA_OFFERING memakai teks web sendiri (bukan istilah teknis server)', () => {
  assert.equal(PESAN_BAWAAN_TANPA_OFFERING, TEKS_WEB_TANPA_OFFERING);
  assert.doesNotMatch(PESAN_BAWAAN_TANPA_OFFERING, /\banda\b/i);
  assert.doesNotMatch(PESAN_BAWAAN_TANPA_OFFERING, /konfirmasi_tanpa_offering/i);

  const dariMsgServer = klasifikasiGalatSemester(
    galatAxios(409, {
      kode: KODE_GALAT_SEMESTER.TANPA_OFFERING,
      msg: 'Semester ini belum memiliki offering. Kirim konfirmasi_tanpa_offering: true.',
    }),
  );
  assert.deepEqual(dariMsgServer, {
    jenis: 'KONFIRMASI_TANPA_OFFERING',
    status: 409,
    kode: 'SEMESTER_TANPA_OFFERING',
    pesan: TEKS_WEB_TANPA_OFFERING,
  });

  const dariMessageServer = klasifikasiGalatSemester(
    galatAxios(409, {
      kode: KODE_GALAT_SEMESTER.TANPA_OFFERING,
      message: 'Pesan teknis server.',
    }),
  );
  assert.equal(dariMessageServer.pesan, TEKS_WEB_TANPA_OFFERING);

  const tanpaPesanServer = klasifikasiGalatSemester(
    galatAxios(409, { kode: KODE_GALAT_SEMESTER.TANPA_OFFERING }),
  );
  assert.equal(tanpaPesanServer.pesan, TEKS_WEB_TANPA_OFFERING);
});

test('klasifikasiGalatSemester: status bukan 409 TIDAK diklasifikasikan sebagai konfirmasi atau sedang diproses (membunuh mutan M6)', () => {
  for (const statusLain of [400, 422, 500, null]) {
    const tanpaOfferingBukan409 = klasifikasiGalatSemester(
      galatAxios(statusLain, {
        kode: KODE_GALAT_SEMESTER.TANPA_OFFERING,
        msg: 'Galat lain',
      }),
    );
    assert.equal(tanpaOfferingBukan409.jenis, 'GALAT');
    if (statusLain !== 500) assert.equal(tanpaOfferingBukan409.pesan, 'Galat lain');

    const sedangDiprosesBukan409 = klasifikasiGalatSemester(
      galatAxios(statusLain, {
        kode: KODE_GALAT_SEMESTER.SEDANG_DIPROSES,
        msg: 'Galat kunci tak terduga',
      }),
    );
    assert.equal(sedangDiprosesBukan409.jenis, 'GALAT');
    if (statusLain !== 500) assert.equal(sedangDiprosesBukan409.pesan, 'Galat kunci tak terduga');
  }
});

test('klasifikasiGalatSemester: mengenali 409 SEMESTER_SEDANG_DIPROSES dan galat lain', () => {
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

  // Galat jaringan tanpa respons (termasuk luring dengan networkMode 'always'): hasil belum pasti (L-c)
  const jaringan = klasifikasiGalatSemester(new Error('Network Error'), {
    pesanBawaan: 'Gagal memperbarui data',
  });
  assert.equal(jaringan.jenis, 'HASIL_TIDAK_PASTI');
  assert.equal(jaringan.status, null);
  assert.equal(jaringan.pesan, PESAN_SEMESTER_HASIL_TIDAK_PASTI);
});

test('klasifikasiGalatSemester: 5xx tanpa badan JSON belum pasti, 5xx dengan JSON tetap galat biasa (L-c)', () => {
  for (const status of [500, 502, 504, 524]) {
    const gateway = klasifikasiGalatSemester(galatAxios(status, '<html>Bad Gateway</html>'));
    assert.equal(gateway.jenis, 'HASIL_TIDAK_PASTI', String(status));
    assert.equal(gateway.status, status);
    assert.equal(gateway.pesan, PESAN_SEMESTER_HASIL_TIDAK_PASTI);
  }
  const serverJson = klasifikasiGalatSemester(galatAxios(500, { msg: 'Internal Server Error' }));
  assert.equal(serverJson.jenis, 'GALAT');
  assert.equal(serverJson.pesan, 'Terjadi kesalahan saat menyimpan data semester ajaran', 'LOW-4: pesan teknis 5xx tidak tampil');
  assert.doesNotMatch(PESAN_SEMESTER_HASIL_TIDAK_PASTI, /\bAnda\b/);
});

test('OPSI_MUTASI_SEMESTER dan kirimSemesterTerkunci (L-c, L-d)', () => {
  assert.equal(OPSI_MUTASI_SEMESTER.networkMode, 'always');
  assert.ok(Object.isFrozen(OPSI_MUTASI_SEMESTER));
  assert.equal(kirimSemesterTerkunci({}), false);
  assert.equal(kirimSemesterTerkunci({ sedangMengirim: true }), true);
  // Sesudah berhasil tetap terkunci selama jeda sebelum pindah halaman.
  assert.equal(kirimSemesterTerkunci({ sudahBerhasil: true }), true);
  assert.equal(kirimSemesterTerkunci({ kunciKirim: true }), true);
});

test('reducerKonfirmasiSemester dan pembentuk permintaan tambah/ubah: kirim ulang membawa konfirmasi_tanpa_offering: true dan hilang setelah diubah atau ditutup (membunuh mutan M10)', () => {
  const formTambah = {
    tahun_ajaran_id: 'ta-2',
    semester: 'genap',
    is_aktif: 'true',
    is_locked: 'false',
  };

  // Permintaan awal tambah semester: POST tanpa flag
  const awalTambah = buatPermintaanTambahSemester(formTambah);
  assert.deepEqual(awalTambah, {
    method: 'post',
    url: '/api/v1/admin-sekolah/semester-ajaran',
    data: {
      tahun_ajaran_id: 'ta-2',
      semester: 'genap',
      is_aktif: true,
      is_locked: false,
    },
  });
  assert.equal(Object.hasOwn(awalTambah.data, 'konfirmasi_tanpa_offering'), false);

  // Permintaan awal ubah semester: PUT tanpa flag
  const awalUbah = buatPermintaanUbahSemester('sem-99', formTambah);
  assert.deepEqual(awalUbah, {
    method: 'put',
    url: '/api/v1/admin-sekolah/semester-ajaran/sem-99',
    data: {
      tahun_ajaran_id: 'ta-2',
      semester: 'genap',
      is_aktif: true,
      is_locked: false,
    },
  });
  assert.equal(Object.hasOwn(awalUbah.data, 'konfirmasi_tanpa_offering'), false);

  // 1. 409 SEMESTER_TANPA_OFFERING membuka dialog konfirmasi dan menyimpan payload bersih tanpa flag
  const terbuka = reducerKonfirmasiSemester(KEADAAN_AWAL_KONFIRMASI_SEMESTER, {
    type: 'BUTUH_KONFIRMASI',
    pesan: PESAN_BAWAAN_TANPA_OFFERING,
    payload: awalTambah.data,
  });
  assert.equal(terbuka.terbuka, true);
  assert.equal(terbuka.pesan, TEKS_WEB_TANPA_OFFERING);
  assert.equal(Object.hasOwn(terbuka.payloadTertunda, 'konfirmasi_tanpa_offering'), false);

  // 2. Kirim ulang tambah semester membawa POST + konfirmasi_tanpa_offering: true (boolean)
  const ulangTambah = buatPermintaanTambahSemesterUlang(terbuka);
  assert.deepEqual(ulangTambah, {
    method: 'post',
    url: '/api/v1/admin-sekolah/semester-ajaran',
    data: {
      tahun_ajaran_id: 'ta-2',
      semester: 'genap',
      is_aktif: true,
      is_locked: false,
      konfirmasi_tanpa_offering: true,
    },
  });
  assert.equal(typeof ulangTambah.data.konfirmasi_tanpa_offering, 'boolean');

  // Kirim ulang ubah semester membawa PUT + URL ber-id + konfirmasi_tanpa_offering: true
  const ulangUbah = buatPermintaanUbahSemesterUlang('sem-99', terbuka);
  assert.deepEqual(ulangUbah, {
    method: 'put',
    url: '/api/v1/admin-sekolah/semester-ajaran/sem-99',
    data: {
      tahun_ajaran_id: 'ta-2',
      semester: 'genap',
      is_aktif: true,
      is_locked: false,
      konfirmasi_tanpa_offering: true,
    },
  });

  // 3. Mengubah isian sesudah dialog terbuka membatalkan konfirmasi sehingga flag tidak terbawa
  const setelahUbah = reducerKonfirmasiSemester(terbuka, { type: 'ISIAN_DIUBAH' });
  assert.deepEqual(setelahUbah, KEADAAN_AWAL_KONFIRMASI_SEMESTER);
  assert.equal(siapkanPayloadKonfirmasiUlang(setelahUbah), null);
  assert.equal(buatPermintaanTambahSemesterUlang(setelahUbah), null);
  assert.equal(buatPermintaanUbahSemesterUlang('sem-99', setelahUbah), null);

  // 4. Menutup dialog atau selesai (sukses/gagal lain) membersihkan keadaan konfirmasi
  const setelahTutup = reducerKonfirmasiSemester(terbuka, { type: 'TUTUP' });
  assert.deepEqual(setelahTutup, KEADAAN_AWAL_KONFIRMASI_SEMESTER);
  assert.equal(buatPermintaanTambahSemesterUlang(setelahTutup), null);

  const setelahSelesai = reducerKonfirmasiSemester(terbuka, { type: 'SELESAI' });
  assert.deepEqual(setelahSelesai, KEADAAN_AWAL_KONFIRMASI_SEMESTER);
  assert.equal(buatPermintaanUbahSemesterUlang('sem-99', setelahSelesai), null);
});

test('arahan salin dari dialog tanpa offering: simpan nonaktif lalu buka alat salin', async () => {
  const {
    alamatBukaSalin, buatPermintaanTambahSemesterNonaktif, idSemesterDariRespons, reducerKonfirmasiSemester: r,
    KEADAAN_AWAL_KONFIRMASI_SEMESTER: awal,
  } = await import('./aktivasiSemester.js');
  assert.equal(buatPermintaanTambahSemesterNonaktif(awal), null);
  const terbuka = r(awal, {
    type: 'BUTUH_KONFIRMASI',
    pesan: '',
    payload: { tahun_ajaran_id: 'ta-1', semester: 'genap', is_aktif: true, is_locked: false },
  });
  const p = buatPermintaanTambahSemesterNonaktif(terbuka);
  assert.deepEqual(p, {
    method: 'post',
    url: '/api/v1/admin-sekolah/semester-ajaran',
    data: { tahun_ajaran_id: 'ta-1', semester: 'genap', is_aktif: false, is_locked: false },
    lanjutSalin: true,
  });
  assert.equal('konfirmasi_tanpa_offering' in p.data, false);
  assert.equal(idSemesterDariRespons({ msg: 'ok', data: { id: ' s-1 ' } }), 's-1');
  assert.equal(idSemesterDariRespons({ data: {} }), '');
  assert.equal(alamatBukaSalin('s 1'), '/dashboard/admin-sekolah/semester-ajaran?salin=s%201');
  assert.equal(alamatBukaSalin(''), '/dashboard/admin-sekolah/semester-ajaran');
});

// ------------------------------------------------------------------ perbaikan sesudah review G2-B

test('pesanGalatPengguna: msg lalu message; 5xx dan pesan teknis server diganti pesan bawaan (LOW-4)', async () => {
  const { pesanGalatPengguna } = await import('./aktivasiSemester.js');
  assert.equal(pesanGalatPengguna(galatAxios(400, { msg: 'Semester sudah ada' }), 'B'), 'Semester sudah ada');
  assert.equal(pesanGalatPengguna(galatAxios(400, { message: 'Tahun ajaran terkunci' }), 'B'), 'Tahun ajaran terkunci');
  assert.equal(pesanGalatPengguna(galatAxios(500, { msg: 'Gagal' }), 'B'), 'B');
  assert.equal(pesanGalatPengguna(galatAxios(404, { msg: 'Internal Server Error' }), 'B'), 'B');
  assert.equal(pesanGalatPengguna(new Error('Network Error'), 'B'), 'B');
  assert.doesNotMatch(PESAN_SEMESTER_HASIL_TIDAK_PASTI, /server/i);
});

test('aksiDialogTambahSemester: tombol salin menyimpan NONAKTIF lalu salin, tombol peringatan mengaktifkan (M6)', async () => {
  const { aksiDialogTambahSemester, KETERANGAN_SIMPAN_NONAKTIF_LALU_SALIN } = await import('./aktivasiSemester.js');
  const konfirmasi = reducerKonfirmasiSemester(KEADAAN_AWAL_KONFIRMASI_SEMESTER, {
    type: 'BUTUH_KONFIRMASI',
    payload: { tahun_ajaran_id: 'ta-1', semester: 'ganjil', is_aktif: 'true', is_locked: 'false' },
  });
  const dikirim = [];
  const aksi = aksiDialogTambahSemester((buat) => dikirim.push(buat(konfirmasi)));

  aksi.aksiSalin.onClick();
  assert.equal(dikirim.length, 1);
  assert.equal(dikirim[0].data.is_aktif, false, 'semester tersimpan nonaktif');
  assert.equal('konfirmasi_tanpa_offering' in dikirim[0].data, false);
  assert.equal(dikirim[0].lanjutSalin, true);
  assert.equal(dikirim[0].method, 'post');

  aksi.onKonfirmasi();
  assert.equal(dikirim[1].data.is_aktif, true);
  assert.equal(dikirim[1].data.konfirmasi_tanpa_offering, true);
  assert.notEqual(dikirim[1].lanjutSalin, true);

  assert.equal(aksi.aksiSalin.label, 'Simpan Nonaktif lalu Salin');
  assert.match(KETERANGAN_SIMPAN_NONAKTIF_LALU_SALIN, /sesudah hasil salinan ditinjau/, 'MEDIUM-4');
  assert.doesNotMatch(KETERANGAN_SIMPAN_NONAKTIF_LALU_SALIN, /sesudah jadwal ditinjau/);
});

test('tombolDialogMemproses: spinner hanya di tombol yang diklik (MEDIUM-3)', async () => {
  const { tombolDialogMemproses } = await import('./aktivasiSemester.js');
  assert.equal(tombolDialogMemproses({ memproses: true, aksiDiklik: 'salin' }), 'salin');
  assert.equal(tombolDialogMemproses({ memproses: true, aksiDiklik: 'konfirmasi' }), 'konfirmasi');
  assert.equal(tombolDialogMemproses({ memproses: false, aksiDiklik: 'salin' }), null);
  assert.equal(tombolDialogMemproses({ memproses: true, aksiDiklik: null }), null);
  assert.equal(tombolDialogMemproses(), null);
});

test('navigasiSesudahTambahSemester: jeda hanya untuk simpan biasa (MEDIUM-5)', async () => {
  const { navigasiSesudahTambahSemester } = await import('./aktivasiSemester.js');
  assert.deepEqual(navigasiSesudahTambahSemester({ berhasil: true, permintaan: { url: 'x' } }),
    { alamat: '/dashboard/admin-sekolah/semester-ajaran', tundaMs: 3000 });
  assert.equal(navigasiSesudahTambahSemester({ berhasil: true, permintaan: { lanjutSalin: true } }), null);
  assert.equal(navigasiSesudahTambahSemester({ berhasil: false }), null);
});
