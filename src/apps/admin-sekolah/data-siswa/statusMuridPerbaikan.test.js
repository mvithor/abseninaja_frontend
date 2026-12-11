import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  AKIBAT_ULANG_TINDAKAN_MURID,
  INFO_TINDAKAN_MURID,
  OPSI_MUTASI_STATUS_MURID,
  PESAN_HASIL_STATUS_TIDAK_PASTI,
  PESAN_PKL_GAGAL_BAWAAN,
  PESAN_PKL_GAGAL_SERVER,
  PESAN_STATUS_MURID_BELUM_TERSEDIA,
  TINDAKAN_STATUS_MURID,
  aksiStatusBarisMuridAktif,
  bacaGalatStatusMurid,
  bacaHasilStatusMurid,
  bukaDialogStatusMurid,
  dialogStatusDariSaranHapus,
  kunciSasaranMurid,
  luruskanPeringatanPkl,
} from './statusMurid.js';
import { SARAN_HAPUS } from '../../../utils/penolakanHapus.js';

const UUID = '11111111-2222-4333-8444-555555555555';
const baca = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

test('M1/A-M2: semua 5xx pada status murid belum pasti dan tanpa teks Inggris', () => {
  for (const respons of [
    { status: 502, data: '<html>Bad Gateway</html>' },
    { status: 504, data: '' },
    { status: 500, data: { msg: 'Internal Server Error' } },
    { status: 503, data: { message: 'Service Unavailable' } },
  ]) {
    const info = bacaGalatStatusMurid({ response: respons });
    assert.equal(info.hasilTidakPasti, true, `status ${respons.status}`);
    assert.equal(info.pesan, PESAN_HASIL_STATUS_TIDAK_PASTI);
    assert.doesNotMatch(info.pesan, /Internal Server Error/i);
  }
  assert.equal(OPSI_MUTASI_STATUS_MURID.networkMode, 'always');
  assert.equal(OPSI_MUTASI_STATUS_MURID.retry, false);
});

test('A-M6: 404 umum backend lama berarti belum tersedia, 404 berkode tetap pesan server', () => {
  const lama = bacaGalatStatusMurid({ response: { status: 404, data: { error: 'Endpoint not found' } } });
  assert.equal(lama.layananBelumTersedia, true);
  assert.equal(lama.pesan, PESAN_STATUS_MURID_BELUM_TERSEDIA);
  assert.equal(lama.hasilTidakPasti, false);
  const tidakAda = bacaGalatStatusMurid({ response: { status: 404, data: { msg: 'Murid tidak ditemukan.', kode: 'SISWA_TIDAK_ADA' } } });
  assert.equal(tidakAda.layananBelumTersedia, false);
  assert.equal(tidakAda.pesan, 'Murid tidak ditemukan.');
});

test('galat lokal tanpa kirim tidak dianggap belum pasti', () => {
  const lokal = bacaGalatStatusMurid(Object.assign(new Error('Permintaan tidak valid.'), { tanpaKirim: true }));
  assert.equal(lokal.hasilTidakPasti, false);
  assert.equal(lokal.pesan, 'Permintaan tidak valid.');
});

test('kunciSasaranMurid: satu kunci per murid, tidak peka huruf besar', () => {
  assert.equal(kunciSasaranMurid(UUID.toUpperCase()), `murid:${UUID}`);
  assert.equal(kunciSasaranMurid(''), null);
  assert.equal(kunciSasaranMurid(null), null);
});

test('M3: aksi baris murid aktif memetakan label Keluarkan ke tindakan keluarkan', () => {
  const aksi = aksiStatusBarisMuridAktif({ id: UUID, User: { name: 'Budi' } });
  const keluarkan = aksi.find((a) => /Keluarkan/.test(a.label));
  const nonaktif = aksi.find((a) => /Nonaktifkan/.test(a.label));
  assert.equal(keluarkan.tindakan, TINDAKAN_STATUS_MURID.KELUARKAN);
  assert.equal(nonaktif.tindakan, TINDAKAN_STATUS_MURID.NONAKTIFKAN);
  assert.match(keluarkan.ariaLabel, /Budi/);
  const dialog = bukaDialogStatusMurid({ id: UUID, User: { name: 'Budi' } }, keluarkan.tindakan);
  assert.equal(dialog.tindakan, 'keluarkan');
  assert.equal(INFO_TINDAKAN_MURID[dialog.tindakan].labelTombol, 'Keluarkan');
});

test('M3 sambungan: tabel memakai aksiStatusBarisMuridAktif dan meneruskan aksi.tindakan', () => {
  const tabel = baca('./List/SiswaTable.jsx');
  assert.match(tabel, /aksiStatusBarisMuridAktif\(dataSiswa\)\.map/);
  assert.match(tabel, /handleAksiStatus\(dataSiswa, aksi\.tindakan\)/);
});

test('M4: saran penolakan hapus membuka dialog status untuk sasaran yang sama', () => {
  const sasaran = { id: UUID, nama: 'Budi' };
  const nonaktif = dialogStatusDariSaranHapus(SARAN_HAPUS.NONAKTIFKAN, sasaran);
  assert.equal(nonaktif.tindakan, 'nonaktifkan');
  assert.equal(nonaktif.id, UUID);
  assert.equal(nonaktif.nama, 'Budi');
  const keluar = dialogStatusDariSaranHapus(SARAN_HAPUS.KELUARKAN_DARI_SEKOLAH, sasaran);
  assert.equal(keluar.tindakan, 'keluarkan');
  assert.equal(dialogStatusDariSaranHapus('LAIN', sasaran), null);
  assert.equal(dialogStatusDariSaranHapus(SARAN_HAPUS.NONAKTIFKAN, { id: 'bukan-uuid' }), null);
});

test('M4 sambungan: dialog hapus murid menerima onAksiSaran yang memakai dialogStatusDariSaranHapus', () => {
  const daftar = baca('../../../views/apps/admin-sekolah/data-siswa/SiswaList.jsx');
  assert.match(daftar, /onAksiSaran=\{handleAksiSaranHapus\}/);
  assert.match(daftar, /const handleAksiSaranHapus = \(kodeSaran\) => \{\s*const sasaran = dialogStatusDariSaranHapus\(kodeSaran, dialogHapus\.target\);/);
});

test('A-M4: akibat nonaktif dan keluar menyebut dompet kantin sesuai backend', () => {
  for (const tindakan of ['nonaktifkan', 'keluarkan']) {
    const teks = INFO_TINDAKAN_MURID[tindakan].akibat.join(' ');
    assert.match(teks, /dompet kantin/);
    assert.match(teks, /bertransaksi/);
    assert.match(teks, /top-up/);
    assert.doesNotMatch(teks, /Anda/);
  }
});

test('E4 PKL: peringatan PKL server ditampilkan apa adanya dan pengulangan menyebut rasio PKL dihitung ulang', () => {
  const gabungan = `Status murid sudah diubah, tetapi sesi login murid belum berhasil dicabut. ${PESAN_PKL_GAGAL_SERVER}`;
  const lurus = luruskanPeringatanPkl(gabungan);
  assert.match(lurus, /Ulangi tindakan yang sama agar dipulihkan/);
  assert.match(lurus, /sesi login murid/);
  assert.doesNotMatch(lurus, /tidak memperbaruinya/i);
  assert.equal(PESAN_PKL_GAGAL_BAWAAN, PESAN_PKL_GAGAL_SERVER);

  const hasil = bacaHasilStatusMurid({ msg: 'ok', peringatan: PESAN_PKL_GAGAL_SERVER, data: { pkl_gagal: true } }, 'nonaktifkan');
  assert.equal(hasil.peringatan, PESAN_PKL_GAGAL_SERVER);
  const teksUlang = AKIBAT_ULANG_TINDAKAN_MURID.join(' ');
  assert.match(teksUlang, /rasio kapasitas mitra PKL dihitung ulang pada pengulangan/i);
  assert.doesNotMatch(teksUlang, /tidak dihitung ulang/i);
  assert.doesNotMatch(teksUlang, /\banda\b/i);
});
