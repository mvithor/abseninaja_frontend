import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BATAS_KANTIN,
  KATEGORI_MENU,
  KUNCI_KANTIN,
  apakahTokenQrBayar,
  bacaStatusGerbangKantin,
  bandingkanKirimanMenu,
  bangunFormDataMenu,
  bangunPayloadCheckout,
  bangunPayloadLimit,
  bangunPayloadMenu,
  bangunPayloadPin,
  bangunPayloadReversal,
  bangunPayloadTopup,
  bisaPratinjauFotoMenu,
  buatKunciIdempotensi,
  formatJamDetik,
  formatRupiah,
  formatWaktu,
  hitungRingkasanKeranjang,
  konteksKirimMenu,
  kunciSasaranMenu,
  labelStatusMurid,
  labelSumberUnitTransaksi,
  labelTahapPg,
  metaJenisTransaksi,
  metaKategoriMenu,
  metaStatusDompet,
  metaStatusPencairan,
  metaStatusUnit,
  pesanGalatKantin,
  rentangTanggalQuery,
  sisaLimitHarian,
  tambahItemKeranjang,
  ubahJumlahKeranjang,
  validasiBerkasFotoMenu,
  validasiCheckout,
  validasiLimitForm,
  validasiMenu,
  validasiPinForm,
  validasiReversal,
  validasiTopup,
} from './kantin.js';

test('KUNCI_KANTIN: setiap kunci bersifat unik dan konsisten untuk cache TanStack Query v5', () => {
  const nilai = Object.values(KUNCI_KANTIN);
  assert.equal(new Set(nilai).size, nilai.length);
  for (const k of nilai) {
    assert.match(k, /^kantin-/);
  }
});

test('formatRupiah dan formatWaktu menormalkan angka bulat & tanggal aman', () => {
  assert.equal(formatRupiah(15000), 'Rp 15.000');
  assert.equal(formatRupiah(0), 'Rp 0');
  assert.equal(formatRupiah(NaN), 'Rp 0');
  assert.equal(formatWaktu(null), '-');
  assert.equal(formatWaktu('bukan-tanggal'), '-');
  assert.notEqual(formatWaktu('2026-11-19T05:00:00.000Z', 'Asia/Jakarta'), '-');

  const rentang = rentangTanggalQuery('2026-11-19', '2026-11-19');
  assert.ok(rentang.dari_tanggal && rentang.sampai_tanggal);
  assert.ok(new Date(rentang.dari_tanggal).getTime() < new Date(rentang.sampai_tanggal).getTime());
});

test('buatKunciIdempotensi menghasilkan kunci unik <= 100 karakter sesuai skema backend', () => {
  const a = buatKunciIdempotensi('kasir');
  const b = buatKunciIdempotensi('kasir');
  assert.notEqual(a, b);
  assert.ok(a.startsWith('kasir-'));
  assert.ok(a.length <= 100);
});

test('metadata chip status unit, kategori, jenis transaksi, dan pencairan memetakan label jelas', () => {
  assert.equal(metaStatusUnit(true).label, 'Unit Aktif');
  assert.equal(metaStatusUnit(false).label, 'Unit Nonaktif');
  assert.equal(metaKategoriMenu('minuman'), 'Minuman');
  assert.equal(KATEGORI_MENU.length, 4);
  assert.deepEqual(metaJenisTransaksi('BELANJA'), { label: 'Belanja Kasir', color: 'primary', tanda: '-' });
  assert.deepEqual(metaJenisTransaksi('TOPUP'), { label: 'Top-Up Saldo', color: 'success', tanda: '+' });
  assert.deepEqual(metaJenisTransaksi('REVERSAL', 'KREDIT'), { label: 'Reversal / Koreksi', color: 'warning', tanda: '+' });
  assert.deepEqual(metaJenisTransaksi('REVERSAL', 'DEBIT'), { label: 'Reversal / Koreksi', color: 'warning', tanda: '-' });
  assert.deepEqual(metaStatusPencairan('DIBATALKAN'), { label: 'Dibatalkan', color: 'error' });
});

test('metaStatusDompet membedakan belum aktif, dinonaktifkan, PIN terkunci, belum ada PIN, dan siap transaksi', () => {
  const sekarang = new Date('2026-11-19T12:00:00.000Z');
  assert.equal(metaStatusDompet(null, sekarang).bisaBelanja, false);
  assert.equal(metaStatusDompet({ is_aktif: false, punya_pin: true }, sekarang).label, 'Dinonaktifkan');
  assert.equal(
    metaStatusDompet({ is_aktif: true, punya_pin: true, terkunci_sampai: '2026-11-19T12:10:00.000Z' }, sekarang).label,
    'PIN Terkunci',
  );
  assert.equal(metaStatusDompet({ is_aktif: true, punya_pin: false }, sekarang).label, 'Belum Ada PIN');
  assert.equal(
    metaStatusDompet({ is_aktif: true, punya_pin: true, terkunci_sampai: '2026-11-19T11:50:00.000Z' }, sekarang).bisaBelanja,
    true,
  );
});

test('operasi keranjang POS menambah, menambah kuantitas, menghapus jika <= 0, dan menghitung total bulat', () => {
  let k = [];
  k = tambahItemKeranjang(k, { id: 1, nama_menu: 'Soto', harga: 10000 });
  k = tambahItemKeranjang(k, { id: 1, nama_menu: 'Soto', harga: 10000 });
  k = tambahItemKeranjang(k, { id: 2, nama_menu: 'Es Teh', harga: 3000 });
  assert.deepEqual(hitungRingkasanKeranjang(k), { jumlahItem: 2, jumlahQty: 3, totalNominal: 23000 });

  k = ubahJumlahKeranjang(k, 2, -1);
  assert.deepEqual(hitungRingkasanKeranjang(k), { jumlahItem: 1, jumlahQty: 2, totalNominal: 20000 });
});

test('validasiMenu, bangunPayloadMenu, dan bangunFormDataMenu mengikuti skema berkas tanpa foto_url bebas', () => {
  const ok = { nama_menu: '  Nasi Goreng  ', kategori: 'makanan', harga: 12000, is_tersedia: true };
  assert.equal(validasiMenu(ok), '');
  assert.deepEqual(bangunPayloadMenu(ok), {
    nama_menu: 'Nasi Goreng',
    kategori: 'makanan',
    harga: 12000,
    is_tersedia: true,
  });
  assert.equal('foto_url' in bangunPayloadMenu({ ...ok, foto_url: 'https://evil.example/a.png' }), false);

  assert.match(validasiMenu({ ...ok, nama_menu: 'A' }), /minimal 2/);
  assert.match(validasiMenu({ ...ok, nama_menu: 'a'.repeat(BATAS_KANTIN.NAMA_MENU_MAX + 1) }), /maksimal 150/);
  assert.match(validasiMenu({ ...ok, harga: -100 }), /minimal 0/);
  assert.match(validasiMenu({ ...ok, harga: 12.5 }), /bilangan bulat/);

  const png = new File(['x'], 'nasgor.png', { type: 'image/png' });
  const heic = new File(['x'], 'nasgor.heic', { type: 'image/heic' });
  const pdf = new File(['%PDF'], 'menu.pdf', { type: 'application/pdf' });
  assert.equal(validasiBerkasFotoMenu(png).valid, true);
  assert.equal(validasiBerkasFotoMenu(heic).valid, true);
  assert.equal(validasiBerkasFotoMenu(pdf).valid, false);
  assert.equal(bisaPratinjauFotoMenu(png), true);
  assert.equal(bisaPratinjauFotoMenu(heic), false);
  assert.equal(validasiMenu({ ...ok, foto_file: png }), '');
  assert.notEqual(validasiMenu({ ...ok, foto_file: pdf }), '');

  const fdFoto = bangunFormDataMenu({ ...ok, foto_file: png, hapus_foto: true });
  assert.equal(fdFoto.get('nama_menu'), 'Nasi Goreng');
  assert.equal(fdFoto.get('harga'), '12000');
  assert.equal(fdFoto.get('foto'), png);
  assert.equal(fdFoto.get('hapus_foto'), null);
  assert.equal(fdFoto.get('foto_url'), null);

  const fdHapus = bangunFormDataMenu({ ...ok, hapus_foto: true });
  assert.equal(fdHapus.get('hapus_foto'), 'true');
  assert.equal(fdHapus.get('foto'), null);
});

test('validasiPinForm & bangunPayloadPin mewajibkan 6 digit dan menyertakan pin_lama hanya saat ubah PIN', () => {
  assert.equal(validasiPinForm({ pin_baru: '012345', punyaPin: false }), '');
  assert.deepEqual(bangunPayloadPin({ pin_baru: '012345', punyaPin: false }), { pin_baru: '012345' });
  assert.match(validasiPinForm({ pin_baru: '12345', punyaPin: false }), /6 digit/);
  assert.match(validasiPinForm({ pin_baru: '123456', pin_lama: '', punyaPin: true }), /PIN lama wajib/);
  assert.deepEqual(bangunPayloadPin({ pin_baru: '654321', pin_lama: '012345', punyaPin: true }), {
    pin_lama: '012345',
    pin_baru: '654321',
  });
});

test('validasiLimitForm & bangunPayloadLimit mendukung null untuk Tanpa Batas', () => {
  assert.equal(validasiLimitForm({ tanpaBatas: true, limit_harian: '' }), '');
  assert.deepEqual(bangunPayloadLimit({ tanpaBatas: true, limit_harian: 10000 }), { limit_harian: null });
  assert.equal(validasiLimitForm({ tanpaBatas: false, limit_harian: 25000 }), '');
  assert.deepEqual(bangunPayloadLimit({ tanpaBatas: false, limit_harian: 25000 }), { limit_harian: 25000 });
  assert.match(validasiLimitForm({ tanpaBatas: false, limit_harian: -1 }), /non-negatif/);
});

test('validasiTopup & bangunPayloadTopup menolak nominal <= 0 dan memangkas catatan', () => {
  const siswa = { id: '550e8400-e29b-41d4-a716-446655440001' };
  assert.match(validasiTopup({ siswa: null, nominal: 10000 }), /Pilih murid/);
  assert.match(validasiTopup({ siswa, nominal: 0 }), /lebih dari 0/);
  assert.equal(validasiTopup({ siswa, nominal: 50000, catatan: ' Titipan wali ' }), '');
  assert.deepEqual(
    bangunPayloadTopup({ siswaId: siswa.id, nominal: 50000, idempotencyKey: 'top-1', catatan: ' Titipan wali ' }),
    { siswa_id: siswa.id, nominal: 50000, idempotency_key: 'top-1', catatan: 'Titipan wali' },
  );
});

test('sisaLimitHarian dan validasiCheckout melindungi saldo kurang, limit harian, unit nonaktif, dan format PIN', () => {
  const sekarang = new Date('2026-11-19T12:00:00.000Z');
  const siswa = { id: '550e8400-e29b-41d4-a716-446655440001' };
  const dompet = { is_aktif: true, punya_pin: true, saldo: 50000, limit_harian: 25000, terkunci_sampai: null };
  const keranjang = [{ menu_id: 1, nama_menu: 'Nasi', harga: 15000, jumlah: 1 }];

  assert.equal(sisaLimitHarian(dompet, 12000), 13000);
  assert.equal(sisaLimitHarian({ limit_harian: null }, 99999), null);

  assert.match(
    validasiCheckout({ siswa, dompet, pemakaianHariIni: 0, keranjang, pin: '012345', unitAktif: false, now: sekarang }),
    /Unit kantin sedang dinonaktifkan/,
  );
  assert.match(
    validasiCheckout({ siswa, dompet, pemakaianHariIni: 15000, keranjang, pin: '012345', unitAktif: true, now: sekarang }),
    /sisa limit harian/,
  );
  assert.match(
    validasiCheckout({ siswa, dompet: { ...dompet, saldo: 10000 }, pemakaianHariIni: 0, keranjang, pin: '012345', unitAktif: true, now: sekarang }),
    /tidak mencukupi/,
  );
  assert.equal(
    validasiCheckout({ siswa, dompet, pemakaianHariIni: 5000, keranjang, pin: '012345', unitAktif: true, now: sekarang }),
    '',
  );

  assert.deepEqual(
    bangunPayloadCheckout({ siswaId: siswa.id, pin: '012345', keranjang, idempotencyKey: 'kasir-1', catatan: '' }),
    {
      siswa_id: siswa.id,
      pin: '012345',
      items: [{ menu_id: 1, jumlah: 1 }],
      idempotency_key: 'kasir-1',
    },
  );
});

test('validasiReversal hanya mengizinkan BELANJA yang belum direversal dengan alasan >= 5 karakter', () => {
  assert.match(validasiReversal({ transaksi: { id: 1, jenis_transaksi: 'TOPUP' }, alasan: 'Salah' }), /Hanya transaksi BELANJA/);
  assert.match(validasiReversal({ transaksi: { id: 1, jenis_transaksi: 'BELANJA', reversal: { id: 2 } }, alasan: 'Salah' }), /sudah pernah/);
  assert.match(validasiReversal({ transaksi: { id: 1, jenis_transaksi: 'BELANJA' }, alasan: 'abc' }), /minimal 5/);
  assert.equal(validasiReversal({ transaksi: { id: 1, jenis_transaksi: 'BELANJA' }, alasan: 'Salah input item' }), '');
  assert.deepEqual(bangunPayloadReversal({ alasan: '  Salah input item  ', idempotencyKey: 'rev-1' }), {
    alasan: 'Salah input item',
    idempotency_key: 'rev-1',
  });
});

test('bacaStatusGerbangKantin membedakan 404 tautan belum ada, 403 nonaktif, dan unit kantin nonaktif', () => {
  assert.equal(
    bacaStatusGerbangKantin({ isError: true, error: { response: { status: 404, data: { kode: 'KANTIN_TIDAK_DITEMUKAN' } } } }).status,
    'tautan_belum_ada',
  );
  assert.equal(
    bacaStatusGerbangKantin({ isError: true, error: { response: { status: 403 } } }).status,
    'terlarang',
  );
  const okNonaktif = bacaStatusGerbangKantin({ isError: false, profilData: { kantin: { is_aktif: false } } });
  assert.equal(okNonaktif.status, 'ok');
  assert.equal(okNonaktif.unitAktif, false);
  assert.equal(
    pesanGalatKantin({ response: { data: { errors: ['A wajib', 'B salah'] } } }, 'fallback'),
    'A wajib, B salah',
  );
});

test('kunci sasaran menu dibedakan per akun, per mode, dan per menu', () => {
  const kunci = [
    kunciSasaranMenu(7, 'buat'), kunciSasaranMenu(8, 'buat'),
    kunciSasaranMenu(7, 'ubah', 3), kunciSasaranMenu(7, 'ubah', 4),
  ];
  assert.equal(new Set(kunci).size, 4);
});

test('bandingkanKirimanMenu membaca daftar sesudah muat ulang tanpa mengklaim lebih dari yang terlihat', () => {
  const awal = { id: 3, nama_menu: 'Soto', kategori: 'makanan', harga: 10000, is_tersedia: true, foto_url: 'lama' };
  const kirim = (mode, tambahan = {}, foto = false) => {
    const payload = bangunFormDataMenu({
      nama_menu: 'Soto', kategori: 'makanan', harga: 12000, is_tersedia: true,
      foto_file: foto ? new File(['x'], 'a.png', { type: 'image/png' }) : null, ...tambahan,
    });
    return konteksKirimMenu({ mode, id: mode === 'ubah' ? 3 : null, payload, awal: mode === 'ubah' ? awal : null });
  };

  assert.match(bandingkanKirimanMenu(kirim('buat'), [{ id: 9, nama_menu: ' soto ' }]), /sudah ada di daftar/);
  assert.match(bandingkanKirimanMenu(kirim('buat'), []), /tidak terlihat/);

  const ubah = kirim('ubah');
  assert.match(bandingkanKirimanMenu(ubah, []), /tidak terlihat/);
  assert.match(bandingkanKirimanMenu(ubah, [awal]), /belum berubah/);
  assert.match(bandingkanKirimanMenu(ubah, [{ ...awal, harga: 12000 }]), /sudah sama dengan isian/);
  assert.match(bandingkanKirimanMenu(ubah, [{ ...awal, harga: 15000 }]), /tidak sama dengan isian/);

  const denganFoto = kirim('ubah', {}, true);
  assert.match(bandingkanKirimanMenu(denganFoto, [{ ...awal, harga: 12000 }]), /tidak sama dengan isian/);
  assert.match(bandingkanKirimanMenu(denganFoto, [{ ...awal, harga: 12000, foto_url: 'baru' }]), /sudah sama dengan isian/);

  const hapusFoto = kirim('ubah', { hapus_foto: true });
  assert.match(bandingkanKirimanMenu(hapusFoto, [{ ...awal, harga: 12000 }]), /tidak sama dengan isian/);
  assert.match(bandingkanKirimanMenu(hapusFoto, [{ ...awal, harga: 12000, foto_url: null }]), /sudah sama dengan isian/);
});

test('pesanGalatKantin dan gerbang tidak meneruskan teks bawaan server berbahasa Inggris atau HTML', () => {
  const galat = (data, status = 500) => ({ response: { status, data } });
  for (const data of [{ msg: 'Internal Server Error' }, { message: 'Bad Gateway' }, { errors: ['Internal Server Error'] }, '<html></html>']) {
    assert.equal(pesanGalatKantin(galat(data), 'Cadangan.'), 'Cadangan.');
  }
  assert.equal(pesanGalatKantin(galat({ msg: 'Saldo tidak cukup.' }, 422)), 'Saldo tidak cukup.');
  assert.equal(pesanGalatKantin(galat({ errors: ['Nominal wajib.', 'Unit wajib.'] }, 422)), 'Nominal wajib., Unit wajib.');
  for (const status of [403, 404]) {
    const { keterangan } = bacaStatusGerbangKantin({ isError: true, error: galat({ msg: 'Endpoint not found' }, status) });
    assert.doesNotMatch(keterangan, /not found/i);
  }
});

test('labelStatusMurid, labelTahapPg, dan labelSumberUnitTransaksi memetakan status baku & isi saldo daring PG', () => {
  assert.equal(labelStatusMurid('alumni'), 'Lulus');
  assert.equal(labelStatusMurid('mutasi_keluar'), 'Pindah / Keluar');
  assert.equal(labelStatusMurid('aktif'), 'Aktif');
  assert.equal(labelStatusMurid('nonaktif'), 'Nonaktif');

  assert.equal(labelTahapPg('MENUNGGU_APPROVE_PG'), 'Menunggu persetujuan PG');
  assert.equal(labelTahapPg('DITAHAN_CHARGEBACK'), 'Ditahan karena chargeback');
  assert.equal(labelTahapPg(null), '');
  // Semua nilai yang ditulis backend dikenal, dan tidak satu pun tampil sebagai kode mentah.
  const tahapBackend = [
    'SIAP_KIRIM', 'SEDANG_DIKIRIM_PG', 'MENUNGGU_CEK_PG', 'MENUNGGU_APPROVE_PG', 'SEDANG_APPROVE_PG', 'TERKIRIM',
    'PERLU_VERIFIKASI_MANUAL', 'SELESAI_PG', 'SELESAI_MANUAL', 'TUNAI_SEKOLAH', 'DITAHAN_CHARGEBACK',
    'DITOLAK_AUTH_PG_401', 'DITOLAK_AUTH_PG_403',
  ];
  const label = tahapBackend.map(labelTahapPg);
  assert.equal(new Set(label).size, tahapBackend.length);
  for (const teks of [...label, labelTahapPg('TAHAP_BARU')]) assert.doesNotMatch(teks, /_|[A-Z]{4,}/);
  assert.ok(!label.includes(labelTahapPg('TAHAP_BARU')));

  assert.equal(
    labelSumberUnitTransaksi({ jenis_transaksi: 'TOPUP', kode_transaksi: 'TPG-20261228-ABC123', kantin: null }),
    'Isi Saldo Daring (PG)',
  );
  assert.equal(
    labelSumberUnitTransaksi({ jenis_transaksi: 'TOPUP', kode_transaksi: 'TOP-20261228-ABC123', kantin: null }),
    'Loket Sekolah',
  );
  assert.equal(
    labelSumberUnitTransaksi({ jenis_transaksi: 'BELANJA', kantin: { nama_kantin: 'Kantin A' } }),
    'Kantin A',
  );
  assert.equal(
    labelSumberUnitTransaksi({ jenis_transaksi: 'REFUND', kantin: null }),
    'Pengembalian Saldo',
  );
});

test('apakahTokenQrBayar, validasiCheckout, dan bangunPayloadCheckout mendukung QR bayar dinamis tanpa PIN', () => {
  const sekarang = new Date('2026-12-30T08:00:00.000Z');
  const siswa = { id: '550e8400-e29b-41d4-a716-446655440001', status: 'aktif' };
  const dompet = { is_aktif: true, punya_pin: true, saldo: 50000, limit_harian: 30000, terkunci_sampai: null };
  const keranjang = [{ menu_id: 1, nama_menu: 'Nasi Goreng', harga: 15000, jumlah: 1 }];
  const tokenValid = 'EDPQR1.AbCdEfGhIjKlMnOpQrStUvWxYz012345';

  assert.equal(apakahTokenQrBayar(tokenValid), true);
  assert.equal(apakahTokenQrBayar('QR-KARTU-001'), false);
  assert.equal(apakahTokenQrBayar('EDPQR1.pendek'), false);
  assert.match(formatJamDetik('2026-12-30T08:01:05.000Z', 'Asia/Jakarta'), /15[.:]01[.:]05/);

  assert.equal(
    validasiCheckout({
      siswa,
      dompet,
      pemakaianHariIni: 0,
      keranjang,
      pin: '',
      tokenQrBayar: tokenValid,
      unitAktif: true,
      now: sekarang,
    }),
    '',
  );

  assert.match(
    validasiCheckout({
      siswa,
      dompet,
      pemakaianHariIni: 0,
      keranjang,
      pin: '',
      tokenQrBayar: 'EDPQR1.pendek',
      unitAktif: true,
      now: sekarang,
    }),
    /Kode QR bayar tidak valid/,
  );

  // Token QR HP kedaluwarsa ditolak pada percobaan baru, namun tetap lolos pada kirimUlang (replay timeout)
  assert.match(
    validasiCheckout({
      siswa,
      dompet,
      pemakaianHariIni: 0,
      keranjang,
      pin: '',
      tokenQrBayar: tokenValid,
      tokenQrKedaluwarsaPada: '2026-12-30T07:59:59.000Z',
      unitAktif: true,
      now: sekarang,
    }),
    /sudah kedaluwarsa/,
  );
  assert.equal(
    validasiCheckout({
      siswa,
      dompet,
      pemakaianHariIni: 0,
      keranjang,
      pin: '',
      tokenQrBayar: tokenValid,
      tokenQrKedaluwarsaPada: '2026-12-30T07:59:59.000Z',
      unitAktif: true,
      now: sekarang,
      kirimUlang: true,
    }),
    '',
  );

  // Batas jumlah per item (>1000) dan catatan (>500) selaras dengan skema backend
  assert.match(
    validasiCheckout({
      siswa,
      dompet: { ...dompet, saldo: 99999999, limit_harian: null },
      keranjang: [{ menu_id: 1, nama_menu: 'Air', harga: 1000, jumlah: 1001 }],
      pin: '123456',
      now: sekarang,
    }),
    /1 sampai 1000/,
  );
  assert.match(
    validasiCheckout({
      siswa,
      dompet,
      keranjang,
      pin: '123456',
      catatan: 'x'.repeat(501),
      now: sekarang,
    }),
    /maksimal 500/,
  );

  assert.deepEqual(
    bangunPayloadCheckout({
      siswaId: siswa.id,
      tokenQrBayar: tokenValid,
      keranjang,
      idempotencyKey: 'kasir-qr-1',
      catatan: ' Tanpa sambal ',
    }),
    {
      siswa_id: siswa.id,
      token_qr_bayar: tokenValid,
      items: [{ menu_id: 1, jumlah: 1 }],
      idempotency_key: 'kasir-qr-1',
      catatan: 'Tanpa sambal',
    },
  );

  // Unit Koperasi POS: Saku Koperasi ditolak di KANTIN, lolos di KOPERASI melebihi limit makan siang, payload bawa sumber_saku_id
  const sakuKop = { id: 9, nama_saku: 'Saku ATK', kategori: 'KOPERASI', saldo: 30000 };
  const keranjangKop = [{ menu_id: 2, nama_menu: 'Buku Paket', harga: 25000, jumlah: 1 }];
  assert.match(
    validasiCheckout({
      siswa,
      dompet: { ...dompet, limit_harian: 10000 },
      jenisUnit: 'KANTIN',
      sumberSaku: sakuKop,
      keranjang: keranjangKop,
      pin: '123456',
      now: sekarang,
    }),
    /unit Koperasi Sekolah/,
  );
  assert.equal(
    validasiCheckout({
      siswa,
      dompet: { ...dompet, saldo: 5000, limit_harian: 10000 },
      jenisUnit: 'KOPERASI',
      sumberSaku: sakuKop,
      keranjang: keranjangKop,
      pin: '123456',
      now: sekarang,
    }),
    '',
  );
  assert.equal(
    bangunPayloadCheckout({
      siswaId: siswa.id,
      pin: '123456',
      sumberSakuId: 9,
      keranjang: keranjangKop,
      idempotencyKey: 'kasir-kop-1',
    }).sumber_saku_id,
    9,
  );
});
