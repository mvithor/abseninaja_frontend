import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DAFTAR_BANK_OUTBOUND_OPSI,
  KUNCI_SESI_MURID,
  MAKS_SAKU_AKTIF_PER_DOMPET,
  bacaSesiMurid,
  bangunPayloadBayarQr,
  bangunPayloadSimpanSaku,
  formatLabelBulan,
  hapusSesiMurid,
  hitungSisaDetik,
  labelJenisKegiatan,
  labelJenisMutasiSaku,
  labelJenisUnit,
  labelKategoriSaku,
  sasaranBayarKegiatan,
  sasaranBayarQrMurid,
  sasaranPindahDanaSaku,
  simpanSesiMurid,
  validasiAjukanPencairanKegiatan,
  validasiAmbangSaldoMenipis,
  validasiAturPinMurid,
  validasiBayarKegiatan,
  validasiBayarQrKantin,
  validasiBuatKegiatan,
  validasiBuatQrCpm,
  validasiBulanRingkasan,
  validasiCairkanTabunganSemester,
  validasiMasukMurid,
  validasiPengaturanJendelaTabungan,
  validasiPindahDanaSaku,
  validasiPutuskanPencairanKegiatan,
  validasiSimpanSaku,
  validasiTutupSaku,
} from './aturanEdupayMurid.js';

const KODE_KANTIN_VALID = 'EDPKNT1.10.5.AbCdEfGhIjKlMnOpQrStUv';

test('sesi murid: simpan, baca, dan hapus sesi via sessionStorage aman', () => {
  const peta = new Map();
  const storage = {
    getItem: (k) => (peta.has(k) ? peta.get(k) : null),
    setItem: (k, v) => peta.set(k, String(v)),
    removeItem: (k) => peta.delete(k),
  };

  assert.equal(bacaSesiMurid(storage), null);
  simpanSesiMurid({ accessToken: 'tok-123', nama: 'Budi', role: 'siswa' }, storage);
  assert.deepEqual(bacaSesiMurid(storage), { accessToken: 'tok-123', nama: 'Budi', role: 'siswa' });
  assert.ok(peta.has(KUNCI_SESI_MURID));
  hapusSesiMurid(storage);
  assert.equal(bacaSesiMurid(storage), null);
});

test('validasiBayarQrKantin & bangunPayloadBayarQr: mode nominal langsung dan mode pilih menu', () => {
  const dompet = { is_aktif: true, punya_pin: true, saldo: 50000, limit_harian: 30000, terkunci_sampai: null };
  const sekarang = new Date('2026-12-30T10:00:00.000Z');

  assert.match(
    validasiBayarQrKantin({ kodeQrKantin: 'TIDAK-VALID', nominal: 10000, pin: '123456', dompet, now: sekarang }),
    /Kode QR kantin tidak valid/,
  );
  assert.match(
    validasiBayarQrKantin({ kodeQrKantin: KODE_KANTIN_VALID, nominal: 50, pin: '123456', dompet, now: sekarang }),
    /Nominal pembayaran/,
  );
  assert.match(
    validasiBayarQrKantin({ kodeQrKantin: KODE_KANTIN_VALID, nominal: 25000, pin: '123456', dompet, sisaLimit: 10000, now: sekarang }),
    /sisa limit harian/,
  );
  assert.equal(
    validasiBayarQrKantin({ kodeQrKantin: KODE_KANTIN_VALID, nominal: 15000, pin: '123456', dompet, sisaLimit: 20000, now: sekarang }),
    '',
  );
  // Saat kirim ulang (hasil belum pasti), cek saldo & sisa limit diserahkan ke server
  assert.equal(
    validasiBayarQrKantin({ kodeQrKantin: KODE_KANTIN_VALID, nominal: 15000, pin: '123456', dompet: { ...dompet, saldo: 0 }, sisaLimit: 0, kirimUlang: true, now: sekarang }),
    '',
  );

  assert.deepEqual(
    bangunPayloadBayarQr({
      kodeQrKantin: KODE_KANTIN_VALID,
      mode: 'nominal',
      nominal: 15000,
      pin: '123456',
      idempotencyKey: 'mpm-1',
      catatan: ' Es teh ',
    }),
    {
      kode_qr_kantin: KODE_KANTIN_VALID,
      pin: '123456',
      nominal: 15000,
      idempotency_key: 'mpm-1',
      catatan: 'Es teh',
    },
  );

  const keranjang = [{ menu_id: 2, nama_menu: 'Soto', harga: 12000, jumlah: 2 }];
  assert.equal(
    validasiBayarQrKantin({ kodeQrKantin: KODE_KANTIN_VALID, mode: 'menu', keranjang, pin: '123456', dompet, sisaLimit: 30000, now: sekarang }),
    '',
  );
  assert.deepEqual(
    bangunPayloadBayarQr({
      kodeQrKantin: KODE_KANTIN_VALID,
      mode: 'menu',
      keranjang,
      pin: '123456',
      idempotencyKey: 'mpm-2',
    }),
    {
      kode_qr_kantin: KODE_KANTIN_VALID,
      pin: '123456',
      items: [{ menu_id: 2, jumlah: 2 }],
      total_disetujui: 24000,
      idempotency_key: 'mpm-2',
    },
  );

  assert.notEqual(
    sasaranBayarQrMurid({ kode_qr_kantin: KODE_KANTIN_VALID, nominal: 10000 }),
    sasaranBayarQrMurid({ kode_qr_kantin: KODE_KANTIN_VALID, nominal: 15000 }),
  );
});

test('hitungSisaDetik & validasiAturPinMurid bekerja akurat', () => {
  const now = new Date('2026-12-30T10:00:00.000Z');
  assert.equal(hitungSisaDetik('2026-12-30T10:00:45.000Z', now), 45);
  assert.equal(hitungSisaDetik('2026-12-30T09:59:59.000Z', now), 0);

  assert.match(validasiAturPinMurid({ punyaPin: false, sandiAkun: '', pinBaru: '123456', konfirmasiPin: '123456' }), /Sandi akun wajib/);
  assert.match(validasiAturPinMurid({ punyaPin: false, bisaAturPin: false, sandiAkun: 'abc', pinBaru: '123456', konfirmasiPin: '123456' }), /belum memiliki unit kantin aktif/);
  assert.match(validasiAturPinMurid({ dompet: { is_aktif: false, punya_pin: true }, pinLama: '123456', pinBaru: '654321', konfirmasiPin: '654321' }), /sedang dinonaktifkan/);
  assert.match(validasiAturPinMurid({ dompet: { is_aktif: true, punya_pin: true, terkunci_sampai: '2026-12-30T10:15:00.000Z' }, pinLama: '123456', pinBaru: '654321', konfirmasiPin: '654321', now }), /terkunci sementara/);
  assert.match(validasiAturPinMurid({ punyaPin: true, pinLama: '123', pinBaru: '654321', konfirmasiPin: '654321' }), /PIN lama/);
  assert.match(validasiAturPinMurid({ punyaPin: true, pinLama: '123456', pinBaru: '654321', konfirmasiPin: '111111' }), /Konfirmasi PIN/);
  assert.equal(validasiAturPinMurid({ punyaPin: false, sandiAkun: 'rahasia', pinBaru: '123456', konfirmasiPin: '123456' }), '');
});

test('paritas keamanan klien: validasiMasukMurid, validasiBuatQrCpm, batas item MPM, dan isolasi sasaran per murid', () => {
  const now = new Date('2026-12-30T10:00:00.000Z');
  const dompetAktif = { is_aktif: true, punya_pin: true, saldo: 50000, terkunci_sampai: null };

  assert.match(validasiMasukMurid({ email: 'bukan-email', password: 'abc' }), /Format email/);
  assert.equal(validasiMasukMurid({ email: 'murid@sekolah.sch.id', password: 'abc' }), '');

  assert.match(validasiBuatQrCpm({ dompet: null, pin: '123456', now }), /belum aktif/);
  assert.match(validasiBuatQrCpm({ dompet: { ...dompetAktif, is_aktif: false }, pin: '123456', now }), /dinonaktifkan/);
  assert.match(validasiBuatQrCpm({ dompet: { ...dompetAktif, punya_pin: false }, pin: '123456', now }), /belum diatur/);
  assert.match(validasiBuatQrCpm({ dompet: { ...dompetAktif, terkunci_sampai: '2026-12-30T10:10:00.000Z' }, pin: '123456', now }), /terkunci sementara/);
  assert.match(validasiBuatQrCpm({ dompet: dompetAktif, pin: '12', now }), /6 digit/);
  assert.equal(validasiBuatQrCpm({ dompet: dompetAktif, pin: '123456', now }), '');

  assert.match(
    validasiBayarQrKantin({ kodeQrKantin: KODE_KANTIN_VALID, kantinAktif: false, nominal: 5000, pin: '123456', dompet: dompetAktif, now }),
    /Unit kantin sedang dinonaktifkan/,
  );
  assert.match(
    validasiBayarQrKantin({
      kodeQrKantin: KODE_KANTIN_VALID,
      mode: 'menu',
      keranjang: [{ menu_id: 1, harga: 1000, jumlah: 1001 }],
      pin: '123456',
      dompet: { ...dompetAktif, saldo: 99999999 },
      now,
    }),
    /1 sampai 1000/,
  );

  assert.notEqual(
    sasaranBayarQrMurid({ siswa_id: 'murid-a', kode_qr_kantin: KODE_KANTIN_VALID, nominal: 10000 }),
    sasaranBayarQrMurid({ siswa_id: 'murid-b', kode_qr_kantin: KODE_KANTIN_VALID, nominal: 10000 }),
  );
});

test('paritas validasi EduPay Pockets (Saku): batas nama, kategori, target, maks 6, duplikat, kunci wali, dan PIN', () => {
  const now = new Date('2027-01-05T02:00:00.000Z');
  const dompetAktif = { is_aktif: true, punya_pin: true, saldo: 50000, terkunci_sampai: null };
  const sakuBebas = { id: 1, nama_saku: 'Tabungan LKS', kategori: 'KOPERASI', saldo: 20000, dikunci_wali: false };
  const sakuTerkunci = { id: 2, nama_saku: 'Study Tour', kategori: 'KEGIATAN', saldo: 30000, dikunci_wali: true };

  // Validasi buat / ubah saku (1:1 dengan skema.js & layanan-saku.js)
  assert.match(validasiSimpanSaku({ namaSaku: 'A', kategori: 'TABUNGAN' }), /2 sampai 60/);
  assert.match(validasiSimpanSaku({ namaSaku: 'Tabungan', kategori: 'CRYPTO' }), /kategori saku/);
  assert.match(validasiSimpanSaku({ namaSaku: 'Tabungan', kategori: 'TABUNGAN', targetNominal: '500' }), /Target nominal/);
  assert.match(validasiSimpanSaku({ namaSaku: 'Tabungan', kategori: 'TABUNGAN', dikunciWali: true, peran: 'siswa' }), /Hanya wali utama/);
  assert.equal(validasiSimpanSaku({ namaSaku: 'Tabungan', kategori: 'TABUNGAN', dikunciWali: true, peran: 'wali_utama' }), '');

  const enamSaku = Array.from({ length: MAKS_SAKU_AKTIF_PER_DOMPET }, (_, i) => ({ id: i + 1, nama_saku: `Saku ${i + 1}` }));
  assert.match(validasiSimpanSaku({ namaSaku: 'Saku Tujuh', kategori: 'TABUNGAN', daftarSakuAktif: enamSaku }), /Maksimal 6/);
  assert.match(
    validasiSimpanSaku({ namaSaku: '  tabungan   lks ', kategori: 'KOPERASI', daftarSakuAktif: [sakuBebas] }),
    /sudah ada/,
  );
  // Ubah saku sendiri dengan nama sama diperbolehkan
  assert.equal(
    validasiSimpanSaku({ namaSaku: 'Tabungan LKS', kategori: 'KOPERASI', daftarSakuAktif: [sakuBebas], sakuIdDiedit: 1 }),
    '',
  );

  // Payload tidak menyertakan dikunci_wali untuk murid
  assert.deepEqual(
    bangunPayloadSimpanSaku({ namaSaku: '  Kas   Kelas ', kategori: 'kegiatan', targetNominal: '100000', dikunciWali: true, peran: 'siswa' }),
    { nama_saku: 'Kas Kelas', kategori: 'KEGIATAN', target_nominal: 100000 },
  );
  assert.deepEqual(
    bangunPayloadSimpanSaku({ namaSaku: 'Study Tour', kategori: 'KEGIATAN', targetNominal: '', dikunciWali: true, peran: 'wali_utama' }),
    { nama_saku: 'Study Tour', kategori: 'KEGIATAN', target_nominal: null, dikunci_wali: true },
  );

  // Validasi pindah dana saku: murid boleh ISI_SAKU ke saku terkunci, dilarang TARIK_SAKU dari saku terkunci
  assert.equal(
    validasiPindahDanaSaku({ arah: 'ISI_SAKU', nominal: '15000', saku: sakuTerkunci, saldoUtama: 50000, dompet: dompetAktif, peran: 'siswa', now }),
    '',
  );
  assert.match(
    validasiPindahDanaSaku({ arah: 'TARIK_SAKU', nominal: '5000', saku: sakuTerkunci, saldoUtama: 50000, pin: '123456', dompet: dompetAktif, peran: 'siswa', now }),
    /dikunci oleh wali utama/,
  );
  // Wali utama boleh TARIK_SAKU dari saku terkunci tanpa PIN murid
  assert.equal(
    validasiPindahDanaSaku({ arah: 'TARIK_SAKU', nominal: '5000', saku: sakuTerkunci, saldoUtama: 50000, dompet: dompetAktif, peran: 'wali_utama', now }),
    '',
  );
  // Murid TARIK_SAKU dari saku bebas wajib PIN 6 digit & cek saldo saku
  assert.match(
    validasiPindahDanaSaku({ arah: 'TARIK_SAKU', nominal: '5000', saku: sakuBebas, saldoUtama: 50000, pin: '', dompet: dompetAktif, peran: 'siswa', now }),
    /6 digit/,
  );
  assert.match(
    validasiPindahDanaSaku({ arah: 'TARIK_SAKU', nominal: '25000', saku: sakuBebas, saldoUtama: 50000, pin: '123456', dompet: dompetAktif, peran: 'siswa', now }),
    /Saldo saku/,
  );
  assert.equal(
    validasiPindahDanaSaku({ arah: 'TARIK_SAKU', nominal: '25000', saku: sakuBebas, saldoUtama: 0, pin: '123456', dompet: dompetAktif, peran: 'siswa', kirimUlang: true, now }),
    '',
  );

  // Validasi tutup saku: murid dilarang menutup saku terkunci, wajib PIN bila bersaldo > 0, tanpa PIN bila saldo 0
  assert.match(validasiTutupSaku({ saku: sakuTerkunci, pin: '123456', dompet: dompetAktif, peran: 'siswa', now }), /dikunci wali utama/);
  assert.match(validasiTutupSaku({ saku: sakuBebas, pin: '', dompet: dompetAktif, peran: 'siswa', now }), /6 digit/);
  assert.equal(validasiTutupSaku({ saku: { ...sakuBebas, saldo: 0 }, pin: '', dompet: dompetAktif, peran: 'siswa', now }), '');
  assert.equal(validasiTutupSaku({ saku: sakuTerkunci, dompet: dompetAktif, peran: 'wali_utama', now }), '');

  // Label bersih tanpa kode mentah & sasaran idempotensi unik
  assert.equal(labelKategoriSaku('KOPERASI'), 'Koperasi / ATK');
  assert.equal(labelJenisMutasiSaku('AUTO_SWEEP_REFUND'), 'Gabung Otomatis (Pengembalian)');
  assert.notEqual(
    sasaranPindahDanaSaku({ siswaId: 'a', sakuId: 1, arah: 'ISI_SAKU', nominal: 10000 }),
    sasaranPindahDanaSaku({ siswaId: 'a', sakuId: 1, arah: 'TARIK_SAKU', nominal: 10000 }),
  );
});

test('Tahap 2-4: validasi Koperasi (bebas limit jajan), Kegiatan Sekolah, dan Tabungan Semester sinkron 1:1 dengan backend', () => {
  const now = new Date('2027-01-10T08:00:00Z');
  const dompetAktif = { is_aktif: true, punya_pin: true, saldo: 50000, terkunci_sampai: null };
  const sakuKop = { id: 11, nama_saku: 'Saku ATK', kategori: 'KOPERASI', saldo: 30000, dikunci_wali: true };
  const sakuTab = { id: 12, nama_saku: 'Tabungan Semester', kategori: 'TABUNGAN', saldo: 40000 };
  const sakuKeg = { id: 13, nama_saku: 'Saku Study Tour', kategori: 'KEGIATAN', saldo: 100000, dikunci_wali: true };

  // Tahap 2: Saku Koperasi ditolak di unit KANTIN, lolos di KOPERASI melebihi sisa limit makan siang
  assert.match(
    validasiBayarQrKantin({
      kodeQrKantin: KODE_KANTIN_VALID,
      jenisUnit: 'KANTIN',
      sumberSaku: sakuKop,
      nominal: 15000,
      pin: '123456',
      dompet: dompetAktif,
      sisaLimit: 10000,
      now,
    }),
    /hanya dapat digunakan pada unit Koperasi Sekolah/,
  );
  assert.match(
    validasiBayarQrKantin({
      kodeQrKantin: KODE_KANTIN_VALID,
      jenisUnit: 'KOPERASI',
      sumberSaku: sakuTab,
      nominal: 15000,
      pin: '123456',
      dompet: dompetAktif,
      sisaLimit: 10000,
      now,
    }),
    /berkategori Koperasi/,
  );
  assert.equal(
    validasiBayarQrKantin({
      kodeQrKantin: KODE_KANTIN_VALID,
      jenisUnit: 'KOPERASI',
      sumberSaku: sakuKop,
      nominal: 25000,
      pin: '123456',
      dompet: dompetAktif,
      sisaLimit: 10000,
      now,
    }),
    '',
  );
  assert.equal(labelJenisUnit('KOPERASI'), 'Koperasi Sekolah');
  assert.equal(labelJenisUnit('KANTIN'), 'Kantin');
  const payloadKop = bangunPayloadBayarQr({
    kodeQrKantin: KODE_KANTIN_VALID,
    nominal: 25000,
    sumberSakuId: 11,
    pin: '123456',
    idempotencyKey: 'kop-1',
  });
  assert.equal(payloadKop.sumber_saku_id, 11);

  // Tahap 3: Kegiatan sekolah (buat, bayar murid/wali, pencairan sekolah, putusan Super Admin)
  assert.match(validasiBuatKegiatan({ nama_kegiatan: 'AB', nominal_tagihan: '50000' }), /3 sampai 120/);
  assert.match(validasiBuatKegiatan({ nama_kegiatan: 'Study Tour', nominal_tagihan: '500' }), /Rp/);
  assert.equal(validasiBuatKegiatan({ nama_kegiatan: 'Study Tour Bali', jenis_kegiatan: 'STUDY_TOUR', nominal_tagihan: '100000' }), '');
  assert.equal(labelJenisKegiatan('KAS_KELAS'), 'Kas Kelas Resmi');

  const kegAktif = { id: 5, status: 'AKTIF', nominal_tagihan: 75000, sudah_bayar: false, saldo_terkumpul: 150000 };
  assert.match(
    validasiBayarKegiatan({ kegiatan: kegAktif, dompet: dompetAktif, sumberSaku: sakuTab, peran: 'siswa', pin: '123456', now }),
    /berkategori Kegiatan/,
  );
  assert.match(
    validasiBayarKegiatan({ kegiatan: kegAktif, dompet: dompetAktif, sumberSaku: sakuKeg, peran: 'siswa', pin: '', now }),
    /6 digit/,
  );
  assert.equal(
    validasiBayarKegiatan({ kegiatan: kegAktif, dompet: dompetAktif, sumberSaku: sakuKeg, peran: 'siswa', pin: '123456', now }),
    '',
  );
  assert.equal(
    validasiBayarKegiatan({ kegiatan: kegAktif, dompet: dompetAktif, sumberSaku: sakuKeg, peran: 'wali_utama', now }),
    '',
  );
  assert.match(
    validasiBayarKegiatan({ kegiatan: { ...kegAktif, sudah_bayar: true }, dompet: dompetAktif, peran: 'wali_utama', now }),
    /sudah lunas/,
  );
  assert.notEqual(
    sasaranBayarKegiatan({ siswaId: 'a', kegiatanId: 5, sumberSakuId: 13 }),
    sasaranBayarKegiatan({ siswaId: 'a', kegiatanId: 5, sumberSakuId: null }),
  );

  assert.match(
    validasiAjukanPencairanKegiatan({
      kegiatan: kegAktif,
      nominal: '200000',
      kode_bank: 'bca',
      nomor_rekening: '1234567890',
      nama_pemilik_rekening: 'SMA Negeri 1',
    }),
    /melebihi saldo terkumpul/,
  );
  assert.equal(
    validasiAjukanPencairanKegiatan({
      kegiatan: kegAktif,
      nominal: '150000',
      kode_bank: 'bca',
      nomor_rekening: '1234567890',
      nama_pemilik_rekening: 'Rekening Resmi SMA Negeri 1',
    }),
    '',
  );
  assert.match(validasiPutuskanPencairanKegiatan({ keputusan: 'SETUJUI', bukti_transfer: 'AB' }), /3 sampai 150/);
  assert.match(validasiPutuskanPencairanKegiatan({ keputusan: 'TOLAK', alasan_tolak: 'abc' }), /minimal 5/);
  assert.equal(validasiPutuskanPencairanKegiatan({ keputusan: 'SETUJUI', bukti_transfer: 'TRF-2027-001' }), '');

  // Tahap 4: Jendela pencairan tabungan akhir semester
  assert.match(
    validasiPengaturanJendelaTabungan({ mulai: '2027-06-30T00:00:00Z', selesai: '2027-06-01T00:00:00Z' }),
    /lebih lambat/,
  );
  assert.equal(
    validasiPengaturanJendelaTabungan({ mulai: '2027-06-01T00:00:00Z', selesai: '2027-06-30T00:00:00Z', catatan: 'Akhir semester' }),
    '',
  );
  assert.match(
    validasiCairkanTabunganSemester({
      jendela: { terbuka_sekarang: false },
      saku: sakuTab,
      dompet: dompetAktif,
      kode_bank: 'bca',
      nomor_rekening: '1234567890',
      nama_pemilik_rekening: 'Budi Santoso',
    }),
    /belum dibuka/,
  );
  assert.match(
    validasiCairkanTabunganSemester({
      jendela: { terbuka_sekarang: true },
      saku: sakuKop,
      dompet: dompetAktif,
      kode_bank: 'bca',
      nomor_rekening: '1234567890',
      nama_pemilik_rekening: 'Budi Santoso',
    }),
    /berkategori Tabungan/,
  );
  assert.match(
    validasiCairkanTabunganSemester({
      jendela: { terbuka_sekarang: true },
      saku: { ...sakuTab, saldo: 2500 },
      dompet: dompetAktif,
      kode_bank: 'bca',
      nomor_rekening: '1234567890',
      nama_pemilik_rekening: 'Budi Santoso',
    }),
    /biaya transfer/,
  );
  assert.equal(
    validasiCairkanTabunganSemester({
      jendela: { terbuka_sekarang: true },
      saku: sakuTab,
      dompet: dompetAktif,
      kode_bank: 'BCA',
      nomor_rekening: '1234567890',
      nama_pemilik_rekening: 'Budi Santoso',
    }),
    '',
  );

  // Paranoid parity: 8 bank outbound sinkron, batas max 500jt, biaya transfer dinamis, kirimUlang pasca timeout/504
  assert.equal(DAFTAR_BANK_OUTBOUND_OPSI.length, 8);
  assert.match(
    validasiAjukanPencairanKegiatan({
      kegiatan: { saldo_terkumpul: 600_000_000 },
      nominal: '500000001',
      kode_bank: 'BCA',
      nomor_rekening: '1234567890',
      nama_pemilik_rekening: 'SMA Negeri 1',
    }),
    /500\.000\.000/,
  );
  assert.match(
    validasiAjukanPencairanKegiatan({
      kegiatan: kegAktif,
      nominal: '10000',
      kode_bank: 'BANK_PALSU',
      nomor_rekening: '1234567890',
      nama_pemilik_rekening: 'SMA Negeri 1',
    }),
    /didukung/,
  );
  assert.equal(
    validasiAjukanPencairanKegiatan({
      kegiatan: { saldo_terkumpul: 0 },
      nominal: '50000',
      kode_bank: 'PERMATA',
      nomor_rekening: '1234567890',
      nama_pemilik_rekening: 'SMA Negeri 1',
      kirimUlang: true,
    }),
    '',
  );
  assert.match(
    validasiBuatKegiatan({ nama_kegiatan: 'Study Tour', nominal_tagihan: '50000', batas_bayar: 'tanggal-palsu' }),
    /batas waktu/,
  );
  assert.match(
    validasiCairkanTabunganSemester({
      jendela: { terbuka_sekarang: true },
      saku: { ...sakuTab, saldo: 3500 },
      dompet: dompetAktif,
      kode_bank: 'BTN',
      nomor_rekening: '1234567890',
      nama_pemilik_rekening: 'Budi Santoso',
      biayaTransfer: 4000,
    }),
    /biaya transfer/,
  );
  assert.equal(
    validasiCairkanTabunganSemester({
      jendela: { terbuka_sekarang: true },
      saku: { ...sakuTab, saldo: 0 },
      dompet: dompetAktif,
      kode_bank: 'BTN',
      nomor_rekening: '1234567890',
      nama_pemilik_rekening: 'Budi Santoso',
      biayaTransfer: 4000,
      kirimUlang: true,
    }),
    '',
  );

  // Operasional Polish: kelas_id kegiatan, ambang saldo menipis, dan bulan ringkasan (1:1 backend)
  assert.match(validasiBuatKegiatan({ nama_kegiatan: 'Kas Kelas', nominal_tagihan: '25000', kelas_id: -3 }), /Kelas sasaran/);
  assert.equal(validasiBuatKegiatan({ nama_kegiatan: 'Kas Kelas', nominal_tagihan: '25000', kelas_id: '7' }), '');
  assert.match(validasiAmbangSaldoMenipis(''), /Masukkan nominal/);
  assert.match(validasiAmbangSaldoMenipis('1000001'), /1\.000\.000/);
  assert.equal(validasiAmbangSaldoMenipis('0'), '');
  assert.equal(validasiAmbangSaldoMenipis('15000'), '');
  assert.match(validasiBulanRingkasan('2026-13'), /YYYY-MM/);
  assert.match(validasiBulanRingkasan('2026-1'), /YYYY-MM/);
  assert.equal(validasiBulanRingkasan('2026-12'), '');
  assert.equal(formatLabelBulan('2026-12'), 'Desember 2026');
});
