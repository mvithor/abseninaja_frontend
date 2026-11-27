import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KODE_GALAT_WALI,
  OPSI_MUTASI_WALI,
  PESAN_SIMPAN_WALI_TIDAK_PASTI,
  adalahEmailSudahDigunakan,
  bacaGalatSimpanWali,
  bangunPayloadUbahWali,
  bangunQuerySertakan,
  buatUrlDropdownSiswaSertakan,
  gabungkanOpsiSiswaTautan,
  labelOpsiSiswaWali,
  normalisasiEmail,
  normalisasiPotretWali,
  samakanEmail,
} from './waliSiswaHelper.js';

const UUID_1 = '11111111-1111-4111-8111-111111111111';
const UUID_2 = '22222222-2222-4222-8222-222222222222';

test('bangunQuerySertakan dan buatUrlDropdownSiswaSertakan mengirim teks koma, bukan sertakan[]', () => {
  assert.equal(bangunQuerySertakan([]), null);
  assert.equal(bangunQuerySertakan('bukan-uuid'), null);
  assert.equal(bangunQuerySertakan([UUID_1, UUID_2, UUID_1.toUpperCase()]), `${UUID_1},${UUID_2}`);

  const url = buatUrlDropdownSiswaSertakan([UUID_1, UUID_2]);
  assert.ok(!url.includes('sertakan[]'), 'tidak boleh memakai format sertakan[]');
  assert.ok(!url.includes('sertakan%5B%5D'), 'tidak boleh memakai format sertakan%5B%5D');
  const parsed = new URL(`http://contoh.test${url}`);
  assert.equal(parsed.pathname, '/api/v1/admin-sekolah/dropdown/siswa');
  assert.equal(parsed.searchParams.get('sertakan'), `${UUID_1},${UUID_2}`);

  assert.equal(buatUrlDropdownSiswaSertakan(''), '/api/v1/admin-sekolah/dropdown/siswa');
});

test('gabungkanOpsiSiswaTautan menjaga murid tidak aktif tertaut dan menandainya (termasuk di backend lama)', () => {
  const potret = normalisasiPotretWali({
    id: 'w-1',
    nama_wali: 'Budi Wali',
    siswa_id: UUID_1,
    nama_siswa: 'Andi Nonaktif',
    tidak_lagi_di_kelas: true,
    hubungan: 'Ayah',
    nomor_telepon: '0812-3456-7890',
    is_wali_utama: true,
  });
  assert.equal(potret.tidak_lagi_di_kelas, true);
  assert.equal(potret.nomor_telepon, '081234567890');

  // Backend baru: murid tertaut ikut di dropdown dengan tidak_lagi_di_kelas: true
  const opsiBaru = gabungkanOpsiSiswaTautan(
    [
      { id: UUID_2, User: { name: 'Siti Aktif' }, Kelas: { nama_kelas: 'X-A' } },
      { id: UUID_1, User: { name: 'Andi Nonaktif' }, Kelas: null, tidak_lagi_di_kelas: true },
    ],
    potret,
  );
  assert.equal(opsiBaru.length, 2);
  const andiBaru = opsiBaru.find((o) => o.id === UUID_1);
  assert.equal(andiBaru.tidak_lagi_di_kelas, true);
  assert.equal(labelOpsiSiswaWali(andiBaru), 'Andi Nonaktif (Tidak lagi aktif)');
  assert.equal(labelOpsiSiswaWali(opsiBaru[0]), 'Siti Aktif — X-A');

  // Backend lama: dropdown tidak menyertakan murid nonaktif -> tetap disisipkan dari potret
  const opsiLama = gabungkanOpsiSiswaTautan(
    [{ id: UUID_2, User: { name: 'Siti Aktif' }, Kelas: { nama_kelas: 'X-A' } }],
    potret,
  );
  assert.equal(opsiLama.length, 2);
  const andiLama = opsiLama.find((o) => o.id === UUID_1);
  assert.equal(andiLama.User.name, 'Andi Nonaktif');
  assert.equal(andiLama.tidak_lagi_di_kelas, true);
});

test('bangunPayloadUbahWali menormalkan hubungan, boolean wali utama, dan membuang string kosong', () => {
  const payload = bangunPayloadUbahWali({
    name: '  Ibu Ani  ',
    siswa_id: UUID_1,
    hubungan: 'Wali Lainnya',
    pekerjaan: '',
    nomor_telepon: '0812 3456 7890',
    alamat: 'Jl. Melati',
    is_wali_utama: 'true',
  });
  assert.deepEqual(payload, {
    name: 'Ibu Ani',
    siswa_id: UUID_1,
    hubungan: 'wali_lainnya',
    pekerjaan: null,
    nomor_telepon: '081234567890',
    alamat: 'Jl. Melati',
    is_wali_utama: true,
  });
});

test('bacaGalatSimpanWali menangani 409 SISWA_TIDAK_AKTIF dan putus jaringan', () => {
  assert.equal(OPSI_MUTASI_WALI.networkMode, 'always');

  const tolak409 = bacaGalatSimpanWali({
    response: {
      status: 409,
      data: {
        kode: KODE_GALAT_WALI.SISWA_TIDAK_AKTIF,
        msg: 'Murid tidak lagi aktif di sekolah.',
      },
    },
  });
  assert.equal(tolak409.status, 409);
  assert.equal(tolak409.kode, 'SISWA_TIDAK_AKTIF');
  assert.equal(tolak409.pesan, 'Murid tidak lagi aktif di sekolah.');
  assert.equal(tolak409.hasilTidakPasti, false);

  const putus = bacaGalatSimpanWali(new Error('Network Error'));
  assert.equal(putus.hasilTidakPasti, true);
  assert.equal(putus.pesan, PESAN_SIMPAN_WALI_TIDAK_PASTI);
});

test('E3: email ganda dibaca dari code EMAIL_SUDAH_DIGUNAKAN (msg & message), dengan cadangan backend lama tanpa code', () => {
  // Tambah wali (682ee2c): memakai msg + code
  const tambahWali = bacaGalatSimpanWali({
    response: {
      status: 400,
      data: { msg: 'Alamat surel telah terdaftar.', code: 'EMAIL_SUDAH_DIGUNAKAN' },
    },
  });
  assert.equal(tambahWali.kode, KODE_GALAT_WALI.EMAIL_SUDAH_DIGUNAKAN);
  assert.equal(adalahEmailSudahDigunakan(tambahWali), true);

  // Ubah akun wali Manajemen Pengguna (682ee2c): memakai message + code
  const ubahAkun = bacaGalatSimpanWali({
    response: {
      status: 400,
      data: { message: 'Alamat surel dipakai akun lain.', code: 'EMAIL_SUDAH_DIGUNAKAN' },
    },
  });
  assert.equal(ubahAkun.kode, KODE_GALAT_WALI.EMAIL_SUDAH_DIGUNAKAN);
  assert.equal(ubahAkun.pesan, 'Alamat surel dipakai akun lain.');
  assert.equal(adalahEmailSudahDigunakan(ubahAkun), true);

  // Galat mentah axios langsung juga dikenali lewat code
  assert.equal(
    adalahEmailSudahDigunakan({
      response: { status: 400, data: { message: 'Teks bebas', code: 'EMAIL_SUDAH_DIGUNAKAN' } },
    }),
    true,
  );

  // Kode lain yang eksplisit tidak boleh salah cocok dari teks
  const kodeLain = bacaGalatSimpanWali({
    response: { status: 400, data: { msg: 'Email sudah digunakan oleh sistem lain', code: 'GALAT_LAIN' } },
  });
  assert.equal(adalahEmailSudahDigunakan(kodeLain), false);

  // Backend lama tanpa code tetap tertangani untuk msg maupun message pada 400
  const lamaTambah = bacaGalatSimpanWali({
    response: { status: 400, data: { msg: 'Email sudah digunakan. Silakan gunakan email lain' } },
  });
  assert.equal(lamaTambah.kode, null);
  assert.equal(adalahEmailSudahDigunakan(lamaTambah), true);

  const lamaUbah = bacaGalatSimpanWali({
    response: { status: 400, data: { message: 'Email sudah digunakan oleh pengguna lain' } },
  });
  assert.equal(adalahEmailSudahDigunakan(lamaUbah), true);
});

test('E3: normalisasiEmail dan samakanEmail tidak peka huruf besar kecil', () => {
  assert.equal(normalisasiEmail('  Wali.Baru@Example.TEST  '), 'wali.baru@example.test');
  assert.equal(normalisasiEmail(null), '');
  assert.equal(samakanEmail('Wali.Baru@Example.TEST', 'wali.baru@example.test'), true);
  assert.equal(samakanEmail('  Wali@Contoh.ID ', 'wali@contoh.id'), true);
  assert.equal(samakanEmail('a@contoh.id', 'b@contoh.id'), false);
  assert.equal(samakanEmail('', ''), false);
});

