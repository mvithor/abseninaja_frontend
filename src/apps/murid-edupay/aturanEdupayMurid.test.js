import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KUNCI_SESI_MURID,
  bacaSesiMurid,
  bangunPayloadBayarQr,
  hapusSesiMurid,
  hitungSisaDetik,
  sasaranBayarQrMurid,
  simpanSesiMurid,
  validasiAturPinMurid,
  validasiBayarQrKantin,
  validasiBuatQrCpm,
  validasiMasukMurid,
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
