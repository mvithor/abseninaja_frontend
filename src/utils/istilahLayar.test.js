// R-L1: istilah teknis tidak tampil di layar; makna kalimat server dan aturan sandi tetap.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bahasaLayar } from './istilahLayar.js';
import {
  AKIBAT_ULANG_TINDAKAN_MURID, INFO_KELUARKAN_DARI_NONAKTIF, INFO_TINDAKAN_MURID, bacaHasilStatusMurid,
} from '../apps/admin-sekolah/data-siswa/statusMurid.js';
import { PESAN_CACHE_GAGAL_BAWAAN, bacaHasilAktifkanMurid } from '../apps/admin-sekolah/data-siswa/Nonaktif/muridTidakDiSekolah.js';
import { bacaHasilStatusAdmin, kontenDialogStatusAdmin } from '../apps/admin-sekolah/user-admin/statusAdmin.js';
import { PESAN_TAMBAH_SISWA_TIDAK_PASTI } from '../apps/admin-sekolah/data-siswa/Add/tambahSiswaHelper.js';
import { KETERANGAN_SANDI_BARU, bacaPesanGalatAktivasi, periksaSandiBaru } from '../views/authentication/authForms/aktivasi.js';

const TEKNIS = /cache|token|byte|\bNIS\b/i;
const SERVER_MURID = 'Status murid sudah diubah, tetapi sesi login wali belum berhasil dicabut; cache hak akses belum berhasil dibersihkan (perubahan dapat tertunda hingga satu menit); token notifikasi perangkat belum berhasil dihapus. Ulangi tindakan yang sama agar efeknya dipulihkan.';
const SERVER_ADMIN = 'Admin sudah dinonaktifkan, tetapi cache hak aksesnya belum berhasil dibersihkan (perubahan dapat tertunda hingga satu menit); token notifikasi perangkatnya belum berhasil dihapus. Ulangi Nonaktifkan agar efeknya dipulihkan.';

test('peringatan server diterjemahkan tanpa kehilangan butir', () => {
  const murid = bacaHasilStatusMurid({ peringatan: SERVER_MURID }, 'nonaktifkan').peringatan;
  assert.doesNotMatch(murid, TEKNIS);
  assert.match(murid, /sesi login wali belum berhasil dicabut; pembaruan hak akses belum berhasil \(perubahan dapat tertunda hingga satu menit\); penghentian notifikasi ke perangkat belum berhasil\./);
  const admin = bacaHasilStatusAdmin({ peringatan: SERVER_ADMIN }, 'nonaktifkan').peringatan;
  assert.doesNotMatch(admin, TEKNIS);
  assert.match(admin, /pembaruan hak aksesnya belum berhasil .*penghentian notifikasi ke perangkatnya belum berhasil\./);
  assert.equal(bahasaLayar('Murid tidak ditemukan.'), 'Murid tidak ditemukan.');
  assert.equal(bahasaLayar(null), null);
});

test('peringatan hak akses saat aktivasi murid tampil sekali saja', () => {
  const hasil = bacaHasilAktifkanMurid({
    peringatan: 'Murid sudah diaktifkan, tetapi cache hak akses belum berhasil dibersihkan (perubahan dapat tertunda hingga satu menit).',
    data: { efek: { cache_gagal: true } },
  });
  assert.deepEqual(hasil.daftarPeringatan, [PESAN_CACHE_GAGAL_BAWAAN]);
});

test('teks tetap layar tidak memuat istilah teknis', () => {
  const semua = [
    ...Object.values(INFO_TINDAKAN_MURID).flatMap((i) => [i.ringkasan, ...i.akibat]),
    INFO_KELUARKAN_DARI_NONAKTIF.ringkasan,
    ...INFO_KELUARKAN_DARI_NONAKTIF.akibat,
    ...AKIBAT_ULANG_TINDAKAN_MURID,
    PESAN_CACHE_GAGAL_BAWAAN,
    PESAN_TAMBAH_SISWA_TIDAK_PASTI,
    KETERANGAN_SANDI_BARU,
    kontenDialogStatusAdmin({ aksi: 'aktifkan', nama: 'A' }).deskripsi,
    kontenDialogStatusAdmin({ aksi: 'nonaktifkan', nama: 'A' }).deskripsi,
    kontenDialogStatusAdmin({ aksi: 'nonaktifkan', nama: 'A', ulang: true }).deskripsi,
  ];
  for (const teks of semua) {
    assert.doesNotMatch(teks, TEKNIS, teks);
    assert.doesNotMatch(teks, /\bAnda\b/);
  }
});

test('aturan sandi tidak berubah: 72 byte UTF-8 diterima, 73 ditolak, juga pesan dari server', () => {
  assert.equal(periksaSandiBaru(`${'a'.repeat(71)}1`), null);
  assert.notEqual(periksaSandiBaru(`${'a'.repeat(72)}1`), null);
  assert.equal(periksaSandiBaru(`${'é'.repeat(35)}a1`), null);
  assert.notEqual(periksaSandiBaru(`${'é'.repeat(36)}1`), null);
  const dariServer = bacaPesanGalatAktivasi({ response: { data: { msg: 'Sandi baru terlalu panjang (maksimal 72 byte).' } } });
  assert.equal(dariServer, periksaSandiBaru('é'.repeat(40)));
});
