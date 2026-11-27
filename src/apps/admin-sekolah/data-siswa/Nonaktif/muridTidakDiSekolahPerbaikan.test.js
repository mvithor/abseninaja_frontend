import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  PESAN_AKTIFKAN_BELUM_TERSEDIA,
  PESAN_DAFTAR_BELUM_TERSEDIA,
  PESAN_HASIL_AKTIFKAN_TIDAK_PASTI,
  PESAN_PKL_GAGAL_AKTIFKAN,
  aksiBarisMuridTidakDiSekolah,
  bacaGalatDaftarMuridTidakDiSekolah,
  bacaHasilAktifkanMurid,
  daftarMuridTidakDiSekolahBelumTersedia,
  keadaanTampilDaftarMuridTidakDiSekolah,
  klasifikasiGalatAktifkanMurid,
  nilaiAwalStatusDariBaris,
  ulangiMuatDaftarMuridTidakDiSekolah,
  variabelKirimAktifkan,
} from './muridTidakDiSekolah.js';
import { PESAN_PKL_GAGAL_BAWAAN, PESAN_PKL_GAGAL_SERVER, bukaDialogStatusMurid } from '../statusMurid.js';

const UUID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const baca = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

test('A-H1: murid nonaktif dapat diulang penonaktifannya, dikeluarkan, atau diaktifkan', () => {
  const aksi = aksiBarisMuridTidakDiSekolah({ id: UUID, nama: 'Sari', status: 'nonaktif' });
  assert.deepEqual(aksi.map((a) => [a.jenis, a.tindakan, a.ulang]), [
    ['status', 'nonaktifkan', true],
    ['status', 'keluarkan', false],
    ['aktifkan', null, false],
  ]);
  assert.ok(aksi.every((a) => a.ariaLabel.includes('Sari')));
});

test('A-H1: murid keluar hanya dapat diulang pengeluarannya atau diterima kembali (nonaktifkan ditolak server)', () => {
  const aksi = aksiBarisMuridTidakDiSekolah({ id: UUID, nama: 'Sari', status: 'mutasi_keluar' });
  assert.deepEqual(aksi.map((a) => [a.jenis, a.tindakan, a.ulang]), [
    ['status', 'keluarkan', true],
    ['aktifkan', null, false],
  ]);
  assert.equal(aksi[1].label, 'Terima kembali');
  assert.deepEqual(aksiBarisMuridTidakDiSekolah({ status: 'alumni' }), []);
});

test('A-H1: pengulangan memakai alasan dan catatan baris; eskalasi memilih alasan keluar baru', () => {
  const baris = { id: UUID, nama: 'Sari', status: 'nonaktif', alasan_kode: 'LAINNYA', catatan_nonaktif: 'izin' };
  assert.deepEqual(nilaiAwalStatusDariBaris(baris, { tindakan: 'nonaktifkan', ulang: true }), { alasanKode: 'LAINNYA', catatan: 'izin' });
  assert.deepEqual(nilaiAwalStatusDariBaris(baris, { tindakan: 'keluarkan', ulang: false }), { alasanKode: '', catatan: '' });
  assert.deepEqual(nilaiAwalStatusDariBaris({ ...baris, alasan_kode: 'CUTI' }, { tindakan: 'keluarkan', ulang: true }), { alasanKode: '', catatan: '' });
  const dialog = bukaDialogStatusMurid(baris, 'nonaktifkan', { ulang: true, nilaiAwal: { alasanKode: 'CUTI', catatan: '' } });
  assert.equal(dialog.ulang, true);
  assert.equal(dialog.id, UUID);
});

test('A-H1 sambungan: tabel memetakan aksiBarisMuridTidakDiSekolah ke handleAksi', () => {
  const tabel = baca('./MuridTidakDiSekolahTable.jsx');
  assert.match(tabel, /aksiBarisMuridTidakDiSekolah\(item\)\.map/);
  assert.match(tabel, /onClick=\{\(\) => handleAksi\(item, aksi\)\}/);
});

test('M2: konfirmasi true hanya bila diminta dan dicentang', () => {
  const murid = { id: UUID, nama: 'Sari' };
  assert.equal(variabelKirimAktifkan({ murid, butuhKonfirmasi: false, sudahKonfirmasi: false }).konfirmasi, false);
  assert.equal(variabelKirimAktifkan({ murid, butuhKonfirmasi: false, sudahKonfirmasi: true }).konfirmasi, false);
  assert.equal(variabelKirimAktifkan({ murid, butuhKonfirmasi: true, sudahKonfirmasi: false }).konfirmasi, false);
  assert.equal(variabelKirimAktifkan({ murid, butuhKonfirmasi: true, sudahKonfirmasi: true }).konfirmasi, true);
  assert.equal(variabelKirimAktifkan({ murid, kelasId: '7' }).kelasId, 7);
  assert.equal(variabelKirimAktifkan({ murid, kelasId: '' }).kelasId, null);
  assert.equal(variabelKirimAktifkan({ murid: null }), null);
});

test('M2 sambungan: dialog aktifkan mengirim hasil variabelKirimAktifkan', () => {
  const dialog = baca('./DialogAktifkanMurid.jsx');
  assert.match(dialog, /onKonfirmasi\(variabelKirimAktifkan\(\{\s*murid,\s*kelasId,\s*butuhKonfirmasi,\s*sudahKonfirmasi,\s*\}\)\)/);
});

test('A-M2: aktifkan dengan 5xx apa pun belum pasti', () => {
  for (const respons of [{ status: 500, data: { msg: 'Internal Server Error' } }, { status: 504, data: { msg: 'x' } }]) {
    const info = klasifikasiGalatAktifkanMurid({ response: respons });
    assert.equal(info.hasilTidakPasti, true);
    assert.equal(info.pesan, PESAN_HASIL_AKTIFKAN_TIDAK_PASTI);
  }
});

test('A-M6: backend lama tampil "belum tersedia" untuk daftar dan aksi', () => {
  const daftarLama = { response: { status: 400, data: { msg: 'ID tidak valid.' } } };
  assert.equal(daftarMuridTidakDiSekolahBelumTersedia(daftarLama), true);
  assert.equal(bacaGalatDaftarMuridTidakDiSekolah(daftarLama), PESAN_DAFTAR_BELUM_TERSEDIA);
  assert.equal(bacaGalatDaftarMuridTidakDiSekolah({ response: { status: 404, data: { error: 'Endpoint not found' } } }), PESAN_DAFTAR_BELUM_TERSEDIA);
  assert.equal(bacaGalatDaftarMuridTidakDiSekolah({ response: { status: 400, data: { msg: 'Status tidak valid.', kode: 'ALASAN_TIDAK_VALID' } } }), 'Status tidak valid.');
  assert.equal(bacaGalatDaftarMuridTidakDiSekolah({ response: { status: 500, data: { msg: 'Internal Server Error' } } }), 'Terjadi kesalahan saat memuat daftar murid tidak di sekolah.');
  const aksiLama = klasifikasiGalatAktifkanMurid({ response: { status: 404, data: { error: 'Endpoint not found' } } });
  assert.equal(aksiLama.jenis, 'BELUM_TERSEDIA');
  assert.equal(aksiLama.pesan, PESAN_AKTIFKAN_BELUM_TERSEDIA);
  assert.equal(aksiLama.hasilTidakPasti, false);
});

test('A-M5: luring tidak pernah menyatakan "tidak ada murid" dan data saringan lama tidak disajikan', () => {
  const awalLuring = keadaanTampilDaftarMuridTidakDiSekolah({ data: undefined, status: 'pending', fetchStatus: 'paused' });
  assert.equal(awalLuring.jenis, 'luring');
  assert.match(awalLuring.pesan, /luring/);

  const lamaSaringanBaru = keadaanTampilDaftarMuridTidakDiSekolah({
    data: { data: [{ id: UUID, status: 'mutasi_keluar' }], total: 1 },
    status: 'success',
    fetchStatus: 'paused',
    isPlaceholderData: true,
  });
  assert.equal(lamaSaringanBaru.jenis, 'luring');
  assert.deepEqual(lamaSaringanBaru.baris, []);

  const memuatSaringanBaru = keadaanTampilDaftarMuridTidakDiSekolah({
    data: { data: [{ id: UUID }], total: 1 }, status: 'success', fetchStatus: 'fetching', isPlaceholderData: true,
  });
  assert.equal(memuatSaringanBaru.jenis, 'memuat');

  const kosongSah = keadaanTampilDaftarMuridTidakDiSekolah({ data: { data: [], total: 0 }, status: 'success', fetchStatus: 'idle' });
  assert.equal(kosongSah.jenis, 'kosong');
  assert.equal(kosongSah.basi, false);

  const dataBasi = keadaanTampilDaftarMuridTidakDiSekolah({ data: { data: [{ id: UUID }], total: 1 }, status: 'success', fetchStatus: 'paused' });
  assert.equal(dataBasi.jenis, 'data');
  assert.equal(dataBasi.basi, true);
  assert.match(dataBasi.pesan, /data terakhir/);

  const galat = keadaanTampilDaftarMuridTidakDiSekolah({ status: 'error', error: { response: { status: 400, data: { msg: 'ID tidak valid.' } } } });
  assert.equal(galat.jenis, 'galat');
  assert.equal(galat.pesan, PESAN_DAFTAR_BELUM_TERSEDIA);
});

test('M1 aktifkan: peringatan PKL tidak menyuruh ulangi tindakan yang tidak ada di layar dan menjelaskan kapan rasio dihitung ulang', () => {
  const hasil = bacaHasilAktifkanMurid({ msg: 'ok', peringatan: PESAN_PKL_GAGAL_SERVER, data: { pkl_gagal: true } });
  assert.deepEqual(hasil.daftarPeringatan, [PESAN_PKL_GAGAL_AKTIFKAN]);
  assert.doesNotMatch(hasil.daftarPeringatan[0], /ulangi tindakan yang sama/i);
  assert.doesNotMatch(hasil.daftarPeringatan[0], /\banda\b/i);
  assert.doesNotMatch(hasil.daftarPeringatan[0], /\bsiswa\b/i);
  assert.match(hasil.daftarPeringatan[0], /hitungan slot sebenarnya/i);
  assert.match(hasil.daftarPeringatan[0], /penempatan PKL/i);
  assert.match(hasil.daftarPeringatan[0], /dibuat, diubah, atau dibatalkan/i);

  const tanpaTeksServer = bacaHasilAktifkanMurid({ msg: 'ok', peringatan: null, data: { pkl_gagal: true } });
  assert.deepEqual(tanpaTeksServer.daftarPeringatan, [PESAN_PKL_GAGAL_AKTIFKAN]);

  const gabungan = bacaHasilAktifkanMurid({
    msg: 'ok',
    peringatan: `Murid sudah diaktifkan, tetapi cache hak akses belum berhasil dibersihkan (perubahan dapat tertunda hingga satu menit). ${PESAN_PKL_GAGAL_SERVER}`,
    data: { efek: { cache_gagal: true }, pkl_gagal: true },
  });
  assert.equal(gabungan.daftarPeringatan.length, 1);
  assert.match(gabungan.daftarPeringatan[0], /pembaruan hak akses/i);
  assert.ok(gabungan.daftarPeringatan[0].includes(PESAN_PKL_GAGAL_AKTIFKAN));
  assert.doesNotMatch(gabungan.daftarPeringatan[0], /ulangi tindakan yang sama/i);

  // Teks untuk nonaktifkan dan keluarkan tetap memakai teks server.
  assert.equal(PESAN_PKL_GAGAL_BAWAAN, PESAN_PKL_GAGAL_SERVER);
});

test('A-M6: daftar tidak diulang untuk 4xx sehingga "belum tersedia" langsung tampil', () => {
  assert.equal(ulangiMuatDaftarMuridTidakDiSekolah(0, { response: { status: 400, data: { msg: 'ID tidak valid.' } } }), false);
  assert.equal(ulangiMuatDaftarMuridTidakDiSekolah(0, { response: { status: 404 } }), false);
  assert.equal(ulangiMuatDaftarMuridTidakDiSekolah(0, { response: { status: 500 } }), true);
  assert.equal(ulangiMuatDaftarMuridTidakDiSekolah(2, new Error('Network Error')), false);
  const layar = baca('../../../../views/apps/admin-sekolah/data-siswa/MuridTidakDiSekolahList.jsx');
  assert.match(layar, /retry: ulangiMuatDaftarMuridTidakDiSekolah,/);
});
