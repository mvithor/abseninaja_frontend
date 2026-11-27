import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  AWALAN_KUERI_PERIKSA_WALI,
  KUNCI_TAMBAH_WALI,
  OPSI_MUTASI_TAMBAH_WALI,
  OPSI_MUTASI_WALI,
  PESAN_SIMPAN_WALI_TIDAK_PASTI,
  adalahEmailSudahDigunakan,
  bacaDaftarPeriksaWali,
  bacaGalatSimpanWali,
  kueriDropdownSiswaUbahWali,
  kueriPeriksaWaliTersimpan,
  kunciUbahWali,
  langkahPemulihanTambahWali,
} from './waliSiswaHelper.js';
import {
  AWALAN_KUERI_PERIKSA_MURID,
  OPSI_MUTASI_TAMBAH_SISWA,
  PESAN_TAMBAH_SISWA_TIDAK_PASTI,
  bacaDaftarPeriksaMurid,
  bacaGalatTambahSiswa,
  kueriPeriksaMuridTersimpan,
} from '../data-siswa/Add/tambahSiswaHelper.js';

const UUID = '33333333-4444-4555-8666-777777777777';
const baca = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

test('A-M2: tambah dan ubah wali serta tambah murid menganggap SEMUA 5xx belum pasti', () => {
  for (const respons of [{ status: 500, data: { msg: 'Internal Server Error' } }, { status: 504, data: { msg: 'x' } }]) {
    const wali = bacaGalatSimpanWali({ response: respons });
    assert.equal(wali.hasilTidakPasti, true);
    assert.equal(wali.pesan, PESAN_SIMPAN_WALI_TIDAK_PASTI);
    const murid = bacaGalatTambahSiswa({ response: respons });
    assert.equal(murid.hasilTidakPasti, true);
    assert.equal(murid.pesan, PESAN_TAMBAH_SISWA_TIDAK_PASTI);
  }
  const pasti = bacaGalatSimpanWali({ response: { status: 400, data: { msg: 'Internal Server Error' } } });
  assert.equal(pasti.hasilTidakPasti, false);
  assert.doesNotMatch(pasti.pesan, /Internal Server Error/);
});

test('A-L5: mutasi berisi sandi atau tautan tidak disimpan di cache mutasi; semua tanpa jeda luring', () => {
  assert.equal(OPSI_MUTASI_TAMBAH_WALI.gcTime, 0);
  assert.equal(OPSI_MUTASI_TAMBAH_SISWA.gcTime, 0);
  for (const opsi of [OPSI_MUTASI_TAMBAH_WALI, OPSI_MUTASI_TAMBAH_SISWA, OPSI_MUTASI_WALI]) {
    assert.equal(opsi.networkMode, 'always');
    assert.equal(opsi.retry, false);
  }
  const form = baca('./Add/WaliSiswaForm.jsx');
  assert.match(form, /\.\.\.OPSI_MUTASI_TAMBAH_WALI,\s*mutationKey: \['tambahWaliSiswa'\]/);
});

test('kueri pemeriksa memakai awalan daftar dan nama yang dikirim', () => {
  const wali = kueriPeriksaWaliTersimpan('  Ibu Ani ');
  assert.deepEqual(wali.queryKey, [...AWALAN_KUERI_PERIKSA_WALI, { q: 'Ibu Ani' }]);
  assert.equal(wali.url, '/api/v1/admin-sekolah/wali-siswa?page=1&limit=10&q=Ibu+Ani');
  assert.equal(kueriPeriksaWaliTersimpan('  ').url, '/api/v1/admin-sekolah/wali-siswa?page=1&limit=10');
  assert.deepEqual(bacaDaftarPeriksaWali({ data: [{ id: 'x', nama_wali: 'Ani', nama_siswa: 'Budi' }] }), [
    { id: 'x', namaWali: 'Ani', namaMurid: 'Budi' },
  ]);
  const murid = kueriPeriksaMuridTersimpan('Budi');
  assert.deepEqual(murid.queryKey, [...AWALAN_KUERI_PERIKSA_MURID, { q: 'Budi' }]);
  assert.match(murid.url, /^\/api\/v1\/admin-sekolah\/siswa\?page=1&limit=10&q=Budi$/);
  assert.deepEqual(bacaDaftarPeriksaMurid({ data: [{ id: 'y', nis: '1', User: { name: 'Budi' }, Kelas: { nama_kelas: 'X' } }] }), [
    { id: 'y', nama: 'Budi', nis: '1', kelas: 'X' },
  ]);
  assert.equal(KUNCI_TAMBAH_WALI, 'wali:tambah');
  assert.equal(kunciUbahWali(UUID.toUpperCase()), `wali:ubah:${UUID}`);
});

test('E2: langkah pemulihan mengarahkan ke tombol terbitkan ulang tautan aktivasi di daftar wali', () => {
  const nonaktif = langkahPemulihanTambahWali({ whatsappAktif: false }).join(' ');
  assert.doesNotMatch(nonaktif, /tidak memiliki jalan untuk memperoleh tautan aktivasi/i);
  assert.doesNotMatch(nonaktif, /tidak dapat ditampilkan ulang/i);
  assert.match(nonaktif, /Terbitkan Ulang Tautan Aktivasi/);
  assert.match(nonaktif, /daftar wali/i);
  assert.match(nonaktif, /aplikasi seluler/);
  assert.match(nonaktif, /menolak email yang sudah dipakai/);
  assert.doesNotMatch(nonaktif, /\banda\b/i);
  const aktif = langkahPemulihanTambahWali({ whatsappAktif: true }).join(' ');
  assert.match(aktif, /Terbitkan Ulang Tautan Aktivasi/);
  assert.match(aktif, /tanpa tautan aktivasi/);
  assert.doesNotMatch(aktif, /tidak memiliki jalan/i);
  assert.equal(adalahEmailSudahDigunakan({ status: 400, pesan: 'Email sudah digunakan. Silakan gunakan email lain' }), true);
  assert.equal(adalahEmailSudahDigunakan({ status: 409, pesan: 'Email sudah digunakan' }), false);
});

test('M10: dropdown ubah wali selalu menyertakan murid tertaut lewat sertakan', () => {
  const kueri = kueriDropdownSiswaUbahWali({ potret: { siswa_id: UUID }, waliData: { siswa_id: UUID } });
  assert.equal(kueri.url, `/api/v1/admin-sekolah/dropdown/siswa?sertakan=${UUID}`);
  assert.deepEqual(kueri.queryKey, ['siswaOptions', UUID]);
  const tanpa = kueriDropdownSiswaUbahWali({});
  assert.equal(tanpa.url, '/api/v1/admin-sekolah/dropdown/siswa');
});

test('M10 sambungan: form ubah wali memakai kueriDropdownSiswaUbahWali untuk kunci dan URL', () => {
  const form = baca('./Edit/WaliSiswaEditForm.jsx');
  assert.match(form, /kueriDropdownSiswaUbahWali\(\{ potret: potretSiswaTertaut, waliData: waliSiswaData \}\)/);
  assert.match(form, /queryKey: kueriDropdown\.queryKey/);
  assert.match(form, /axiosInstance\.get\(kueriDropdown\.url\)/);
});
