import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KODE_GALAT_TAUTAN_WALI,
  OPSI_MUTASI_TAUTAN_WALI,
  PERINGATAN_TAUTAN_RAHASIA,
  PESAN_TAUTAN_BELUM_TERSEDIA,
  PESAN_TAUTAN_TIDAK_PASTI,
  bacaGalatTautanAktivasiWali,
  bacaHasilTautanAktivasiWali,
  bacaRetryAfterDetik,
  bolehTerbitkanUlangTautanWali,
  buatPermintaanTautanAktivasiWali,
  formatWaktuTunggu,
  jawabanTautanMasihBerlaku,
  kunciTerbitkanTautanWali,
  sasaranTerbitkanTautanWali,
} from './tautanAktivasiWali.js';

const UUID_1 = '11111111-2222-4333-8444-555555555555';
const UUID_2 = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';

test('E1 kelayakan baris: hanya wali yang punya akun dan belum aktivasi', () => {
  // Backend baru (682ee2c): bidang punya_akun + status_akun
  assert.equal(bolehTerbitkanUlangTautanWali({ id: UUID_1, punya_akun: true, status_akun: '❌', nama_wali: 'Ibu Ani' }), true);
  assert.equal(bolehTerbitkanUlangTautanWali({ id: UUID_1, punya_akun: true, status_akun: '✅', nama_wali: 'Ibu Ani' }), false);
  assert.equal(bolehTerbitkanUlangTautanWali({ id: UUID_1, punya_akun: false, status_akun: '❌', nama_wali: 'Ibu Ani' }), false);
  assert.equal(bolehTerbitkanUlangTautanWali({ id: UUID_1, punya_akun: false, status_akun: '❌', nama_wali: '-' }), false);
  assert.equal(bolehTerbitkanUlangTautanWali({ id: 'bukan-uuid', punya_akun: true, status_akun: '❌' }), false);
  assert.equal(bolehTerbitkanUlangTautanWali(null), false);

  // Backend lama (origin/main): tanpa bidang punya_akun
  assert.equal(bolehTerbitkanUlangTautanWali({ id: UUID_1, status_akun: '❌', nama_wali: 'Ibu Ani' }), true);
  assert.equal(bolehTerbitkanUlangTautanWali({ id: UUID_1, status_akun: '❌', nama_wali: '-' }), false);
  assert.equal(bolehTerbitkanUlangTautanWali({ id: UUID_1, status_akun: '✅', nama_wali: 'Ibu Ani' }), false);

  assert.deepEqual(
    sasaranTerbitkanTautanWali({ id: UUID_1, punya_akun: true, status_akun: '❌', nama_wali: ' Ibu Ani ', nama_siswa: ' Budi ' }),
    { id: UUID_1, namaWali: 'Ibu Ani', namaMurid: 'Budi' },
  );
  assert.equal(
    sasaranTerbitkanTautanWali({ id: UUID_1, punya_akun: true, status_akun: '✅', nama_wali: 'Ibu Ani' }),
    null,
  );
});

test('E1 permintaan dan opsi mutasi: POST tanpa badan, gcTime 0, tanpa jeda luring dan tanpa ulang otomatis', () => {
  const req = buatPermintaanTautanAktivasiWali(` ${UUID_1} `);
  assert.deepEqual(req, { url: `/api/v1/admin-sekolah/wali-siswa/${UUID_1}/tautan-aktivasi` });
  assert.equal('data' in req, false);
  assert.equal(buatPermintaanTautanAktivasiWali('bukan-uuid'), null);
  assert.equal(buatPermintaanTautanAktivasiWali(''), null);

  assert.equal(OPSI_MUTASI_TAUTAN_WALI.gcTime, 0);
  assert.equal(OPSI_MUTASI_TAUTAN_WALI.networkMode, 'always');
  assert.equal(OPSI_MUTASI_TAUTAN_WALI.retry, false);
  assert.equal(typeof OPSI_MUTASI_TAUTAN_WALI.onMutate, 'function');

  assert.equal(kunciTerbitkanTautanWali(UUID_1.toUpperCase()), `wali:tautan-aktivasi:${UUID_1}`);
  assert.equal(kunciTerbitkanTautanWali(''), null);
});

test('E1 bacaHasilTautanAktivasiWali membaca respons 200 dengan email, tautan, dan total_anak', () => {
  const hasil = bacaHasilTautanAktivasiWali({
    msg: 'Tautan aktivasi wali berhasil dibuat.',
    data: {
      user_id: 42,
      email: 'wali@example.test',
      link_aktivasi: 'https://web.example.test/auth/aktivasi/token-rahasia',
      total_anak: 2,
    },
  });
  assert.deepEqual(hasil, {
    pesan: 'Tautan aktivasi wali berhasil dibuat.',
    userId: 42,
    email: 'wali@example.test',
    linkAktivasi: 'https://web.example.test/auth/aktivasi/token-rahasia',
    totalAnak: 2,
  });

  const kosong = bacaHasilTautanAktivasiWali({});
  assert.equal(kosong.linkAktivasi, null);
  assert.equal(kosong.totalAnak, null);
  assert.doesNotMatch(PERINGATAN_TAUTAN_RAHASIA, /\banda\b/i);
  assert.match(PERINGATAN_TAUTAN_RAHASIA, /rahasia/i);
  assert.match(PERINGATAN_TAUTAN_RAHASIA, /24 jam/i);
});

test('E1 bacaRetryAfterDetik dan formatWaktuTunggu mendukung 1-60+ detik tanpa jepit 30 detik', () => {
  assert.equal(bacaRetryAfterDetik({ 'Retry-After': '45' }), 45);
  assert.equal(bacaRetryAfterDetik({ 'retry-after': '60' }), 60);
  assert.equal(bacaRetryAfterDetik({ 'RETRY-AFTER': '0' }), 1);
  assert.equal(bacaRetryAfterDetik({ get: (k) => (k === 'retry-after' ? '52' : null) }), 52);
  const kini = Date.parse('2026-11-27T10:00:00Z');
  assert.equal(bacaRetryAfterDetik({ 'Retry-After': 'Fri, 27 Nov 2026 10:00:48 GMT' }, kini), 48);
  assert.equal(bacaRetryAfterDetik({}), null);
  assert.equal(bacaRetryAfterDetik({ 'Retry-After': 'tidak-valid' }), null);

  assert.equal(formatWaktuTunggu(45), '45 detik');
  assert.equal(formatWaktuTunggu(60), '1 menit');
  assert.equal(formatWaktuTunggu(75), '1 menit 15 detik');
  assert.equal(formatWaktuTunggu(null), '');
});

test('E1 bacaGalatTautanAktivasiWali menangani semua status/kode (code & kode), 429 Retry-After, backend lama, dan hasil belum pasti', () => {
  // 404 backend lama (Endpoint not found)
  const lama = bacaGalatTautanAktivasiWali({ response: { status: 404, data: { error: 'Endpoint not found' } } });
  assert.equal(lama.layananBelumTersedia, true);
  assert.equal(lama.hasilTidakPasti, false);
  assert.equal(lama.pesan, PESAN_TAUTAN_BELUM_TERSEDIA);
  assert.match(lama.pesan, /belum tersedia/i);

  // 404 wali tidak ditemukan (istilah "siswa" dari server diselaraskan ke "murid")
  const tidakAda = bacaGalatTautanAktivasiWali({ response: { status: 404, data: { msg: 'Wali siswa tidak ditemukan.' } } });
  assert.equal(tidakAda.layananBelumTersedia, false);
  assert.equal(tidakAda.muatUlangDaftar, true);
  assert.equal(tidakAda.pesan, 'Wali murid tidak ditemukan.');

  // 403 AKUN_NONAKTIF (punya code dan kode; pesan server login tidak menyuruh admin hubungi admin)
  const nonaktif = bacaGalatTautanAktivasiWali({
    response: { status: 403, data: { msg: 'Akun dinonaktifkan. Hubungi admin sekolah.', kode: 'AKUN_NONAKTIF', code: 'AKUN_NONAKTIF' } },
  });
  assert.equal(nonaktif.kode, KODE_GALAT_TAUTAN_WALI.AKUN_NONAKTIF);
  assert.equal(nonaktif.muatUlangDaftar, true);
  assert.doesNotMatch(nonaktif.pesan, /Hubungi admin sekolah/i);
  assert.match(nonaktif.pesan, /nonaktif/i);

  // 403 SEKOLAH_WAJIB (memakai code)
  const sekolahWajib = bacaGalatTautanAktivasiWali({
    response: { status: 403, data: { msg: 'Akses ditolak. Jalur ini khusus admin sekolah.', code: 'SEKOLAH_WAJIB' } },
  });
  assert.equal(sekolahWajib.kode, KODE_GALAT_TAUTAN_WALI.SEKOLAH_WAJIB);
  assert.match(sekolahWajib.pesan, /admin sekolah/i);

  // 409 WALI_SUDAH_AKTIVASI, WALI_LINTAS_SEKOLAH, AKUN_PUNYA_PROFIL_LAIN (memakai code)
  const sudahAktif = bacaGalatTautanAktivasiWali({
    response: { status: 409, data: { msg: 'Akun wali sudah diaktivasi.', code: 'WALI_SUDAH_AKTIVASI' } },
  });
  assert.equal(sudahAktif.kode, KODE_GALAT_TAUTAN_WALI.WALI_SUDAH_AKTIVASI);
  assert.equal(sudahAktif.muatUlangDaftar, true);
  assert.equal(sudahAktif.pesan, 'Akun wali sudah diaktivasi.');

  const lintas = bacaGalatTautanAktivasiWali({
    response: { status: 409, data: { msg: 'Tautan aktivasi tidak tersedia untuk wali lintas sekolah.', code: 'WALI_LINTAS_SEKOLAH' } },
  });
  assert.equal(lintas.kode, KODE_GALAT_TAUTAN_WALI.WALI_LINTAS_SEKOLAH);
  assert.equal(lintas.muatUlangDaftar, false);

  const profilLain = bacaGalatTautanAktivasiWali({
    response: { status: 409, data: { msg: 'Tautan aktivasi tidak tersedia untuk akun dengan profil lain.', code: 'AKUN_PUNYA_PROFIL_LAIN' } },
  });
  assert.equal(profilLain.kode, KODE_GALAT_TAUTAN_WALI.AKUN_PUNYA_PROFIL_LAIN);

  // 409 SEDANG_DIPROSES (memakai kode dari jawabGalatBalapan)
  const balapan = bacaGalatTautanAktivasiWali({
    response: { status: 409, data: { msg: 'Data sedang diproses. Coba lagi sebentar lagi.', kode: 'SEDANG_DIPROSES' } },
  });
  assert.equal(balapan.kode, KODE_GALAT_TAUTAN_WALI.SEDANG_DIPROSES);
  assert.match(balapan.pesan, /sedang diproses/i);

  // 429 TERLALU_BANYAK_PERMINTAAN dengan Retry-After
  const batas = bacaGalatTautanAktivasiWali({
    response: {
      status: 429,
      headers: { 'retry-after': '42' },
      data: { msg: 'Terlalu banyak permintaan. Coba lagi sebentar.', code: 'TERLALU_BANYAK_PERMINTAAN' },
    },
  });
  assert.equal(batas.kode, KODE_GALAT_TAUTAN_WALI.TERLALU_BANYAK_PERMINTAAN);
  assert.equal(batas.retryAfterDetik, 42);
  assert.equal(batas.hasilTidakPasti, false);
  assert.match(batas.pesan, /42 detik/);

  // Putus jaringan & 5xx -> hasil belum pasti, jelas menyatakan aman diterbitkan ulang karena tautan lama gugur
  for (const err of [
    new Error('Network Error'),
    { response: { status: 500, data: { msg: 'Internal Server Error' } } },
    { response: { status: 502, data: '<html>Bad Gateway</html>' } },
  ]) {
    const tidakPasti = bacaGalatTautanAktivasiWali(err);
    assert.equal(tidakPasti.hasilTidakPasti, true);
    assert.equal(tidakPasti.pesan, PESAN_TAUTAN_TIDAK_PASTI);
    assert.match(tidakPasti.pesan, /aman diterbitkan ulang/i);
    assert.match(tidakPasti.pesan, /tidak berlaku lagi/i);
    assert.doesNotMatch(tidakPasti.pesan, /\banda\b/i);
  }
});

test('E1 jawabanTautanMasihBerlaku menolak jawaban terlambat dari sesi lama, baris lain, dialog tertutup, atau sesudah lepas', () => {
  const dasar = {
    terpasang: true,
    terbuka: true,
    sesiKirim: 1,
    sesiKini: 1,
    idPermintaanKirim: 3,
    idPermintaanAktif: 3,
    targetIdKirim: UUID_1,
    targetIdAktif: UUID_1,
  };
  assert.equal(jawabanTautanMasihBerlaku(dasar), true);
  assert.equal(jawabanTautanMasihBerlaku({ ...dasar, sesiKini: 2 }), false);
  assert.equal(jawabanTautanMasihBerlaku({ ...dasar, targetIdAktif: UUID_2 }), false);
  assert.equal(jawabanTautanMasihBerlaku({ ...dasar, idPermintaanAktif: 4 }), false);
  assert.equal(jawabanTautanMasihBerlaku({ ...dasar, terbuka: false }), false);
  assert.equal(jawabanTautanMasihBerlaku({ ...dasar, terpasang: false }), false);
});

test('L1 pesan galat dialog tautan memakai istilah "murid" dan tanpa kata "Anda" (termasuk 403 peran) tanpa menelan makna', () => {
  // 403 verifyRole dari server
  const peran403 = bacaGalatTautanAktivasiWali({
    response: { status: 403, data: { msg: 'Forbidden: Anda tidak memiliki akses yang diperlukan' } },
  });
  assert.equal(peran403.hasilTidakPasti, false);
  assert.doesNotMatch(peran403.pesan, /\banda\b/i);
  assert.doesNotMatch(peran403.pesan, /\bforbidden\b/i);
  assert.match(peran403.pesan, /akses ditolak/i);
  assert.match(peran403.pesan, /tidak memiliki akses yang diperlukan/i);

  // 404 wali siswa tidak ditemukan
  const tidakAda = bacaGalatTautanAktivasiWali({
    response: { status: 404, data: { msg: 'Wali siswa tidak ditemukan.' } },
  });
  assert.equal(tidakAda.pesan, 'Wali murid tidak ditemukan.');
  assert.doesNotMatch(tidakAda.pesan, /\bsiswa\b/i);

  // Variasi pesan server yang mengandung "Akun Anda", "Peran Anda", dan "Siswa"
  const variasiAkun = bacaGalatTautanAktivasiWali({
    response: { status: 403, data: { msg: 'Akun Anda tidak berwenang melihat data siswa ini.' } },
  });
  assert.equal(variasiAkun.pesan, 'Akun ini tidak berwenang melihat data murid ini.');
  assert.doesNotMatch(variasiAkun.pesan, /\bakun akun\b/i);

  const variasiSiswaAwal = bacaGalatTautanAktivasiWali({
    response: { status: 400, data: { msg: 'Siswa sudah tidak aktif.' } },
  });
  assert.equal(variasiSiswaAwal.pesan, 'Murid sudah tidak aktif.');

  const variasiPeran = bacaGalatTautanAktivasiWali({
    response: { status: 403, data: { msg: 'Peran Anda tidak diizinkan.' } },
  });
  assert.equal(variasiPeran.pesan, 'Peran akun ini tidak diizinkan.');

  const variasi429 = bacaGalatTautanAktivasiWali({
    response: { status: 429, data: { msg: 'Permintaan Anda terlalu cepat.' } },
  });
  assert.doesNotMatch(variasi429.pesan, /\banda\b/i);
  assert.match(variasi429.pesan, /terlalu cepat/i);
});
