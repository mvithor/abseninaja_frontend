// Logika murni Portal E-Wallet Murid Web (/edupay-murid) tanpa ketergantungan React,
// sehingga dapat diuji langsung dengan node:test.

import { apakahQrKantin, formatRupiah } from '../admin-kantin/kantin.js';

export const KUNCI_SESI_MURID = 'edupay_murid_sesi_v1';
export const MIN_NOMINAL_BAYAR_QR = 100;
export const MAKS_NOMINAL_BAYAR_QR = 10000000;
export const PRESET_NOMINAL_BAYAR = Object.freeze([5000, 10000, 15000, 20000]);

const POLA_PIN = /^[0-9]{6}$/;

export const bacaSesiMurid = (storage = globalThis?.sessionStorage) => {
  try {
    const raw = storage?.getItem(KUNCI_SESI_MURID);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.accessToken !== 'string' || !parsed.accessToken) return null;
    return parsed;
  } catch {
    return null;
  }
};

export const simpanSesiMurid = (sesi, storage = globalThis?.sessionStorage) => {
  try {
    if (!sesi?.accessToken) {
      storage?.removeItem(KUNCI_SESI_MURID);
      return;
    }
    storage?.setItem(KUNCI_SESI_MURID, JSON.stringify(sesi));
  } catch {
    // Abaikan bila penyimpanan peramban dibatasi.
  }
};

export const hapusSesiMurid = (storage = globalThis?.sessionStorage) => {
  try {
    storage?.removeItem(KUNCI_SESI_MURID);
  } catch {
    // Abaikan bila penyimpanan peramban dibatasi.
  }
};

export const sasaranBayarQrMurid = ({ kode_qr_kantin: kodeQr, nominal, items }) => {
  if (Array.isArray(items) && items.length > 0) {
    const barang = items
      .map((it) => `${Number(it.menu_id)}x${Math.trunc(Number(it.jumlah))}`)
      .sort()
      .join(',');
    return `murid:bayar-qr:${String(kodeQr || '')}:items:${barang}`;
  }
  return `murid:bayar-qr:${String(kodeQr || '')}:nom:${Math.trunc(Number(nominal) || 0)}`;
};

export const hitungSisaDetik = (kedaluwarsaPada, now = new Date()) => {
  if (!kedaluwarsaPada) return 0;
  const ms = new Date(kedaluwarsaPada).getTime() - now.getTime();
  if (!Number.isFinite(ms) || ms <= 0) return 0;
  return Math.ceil(ms / 1000);
};

export const validasiBayarQrKantin = ({
  kodeQrKantin,
  mode = 'nominal',
  nominal,
  keranjang = [],
  pin,
  dompet,
  sisaLimit = null,
  catatan = '',
  kirimUlang = false,
  now = new Date(),
}) => {
  const kode = String(kodeQrKantin ?? '').trim();
  if (!apakahQrKantin(kode)) {
    return 'Kode QR kantin tidak valid. Pindai QR resmi di etalase kantin.';
  }
  if (!dompet) return 'Dompet kantin belum aktif.';
  if (!dompet.is_aktif) return 'Dompet kantin sedang dinonaktifkan.';
  if (!dompet.punya_pin) return 'PIN dompet belum diatur. Atur PIN terlebih dahulu pada tab Keamanan PIN.';
  if (dompet.terkunci_sampai && new Date(dompet.terkunci_sampai).getTime() > now.getTime()) {
    return 'Dompet terkunci sementara akibat batas percobaan PIN salah.';
  }

  let total = 0;
  if (mode === 'menu') {
    if (!Array.isArray(keranjang) || keranjang.length === 0) {
      return 'Pilih minimal 1 menu kantin terlebih dahulu.';
    }
    total = keranjang.reduce((acc, it) => acc + Number(it.harga || 0) * Math.trunc(Number(it.jumlah || 0)), 0);
    if (!Number.isFinite(total) || total <= 0) return 'Total belanja menu harus lebih dari Rp 0.';
  } else {
    const angka = Number(nominal);
    if (!Number.isInteger(angka) || angka < MIN_NOMINAL_BAYAR_QR || angka > MAKS_NOMINAL_BAYAR_QR) {
      return `Nominal pembayaran harus bilangan bulat antara ${formatRupiah(MIN_NOMINAL_BAYAR_QR)} hingga ${formatRupiah(MAKS_NOMINAL_BAYAR_QR)}.`;
    }
    total = angka;
  }

  if (!kirimUlang && Number(dompet.saldo) < total) {
    return `Saldo dompet (${formatRupiah(dompet.saldo)}) tidak mencukupi pembayaran (${formatRupiah(total)}).`;
  }
  if (!kirimUlang && sisaLimit !== null && total > sisaLimit) {
    return `Pembayaran melebihi sisa limit harian (${formatRupiah(sisaLimit)}).`;
  }
  if (!POLA_PIN.test(String(pin ?? ''))) {
    return 'PIN transaksi wajib berupa 6 digit angka.';
  }
  if (String(catatan ?? '').trim().length > 500) {
    return 'Catatan maksimal 500 karakter.';
  }
  return '';
};

export const bangunPayloadBayarQr = ({
  kodeQrKantin,
  mode = 'nominal',
  nominal,
  keranjang = [],
  pin,
  idempotencyKey,
  catatan = '',
}) => {
  const teks = String(catatan ?? '').trim();
  return {
    kode_qr_kantin: String(kodeQrKantin).trim(),
    pin: String(pin),
    ...(mode === 'menu'
      ? {
          items: (keranjang || []).map((it) => ({
            menu_id: Number(it.menu_id),
            jumlah: Math.trunc(Number(it.jumlah)),
          })),
        }
      : { nominal: Math.trunc(Number(nominal)) }),
    idempotency_key: idempotencyKey,
    ...(teks ? { catatan: teks } : {}),
  };
};

export const validasiAturPinMurid = ({ punyaPin, sandiAkun, pinLama, pinBaru, konfirmasiPin }) => {
  if (punyaPin) {
    if (!POLA_PIN.test(String(pinLama ?? ''))) return 'PIN lama wajib berupa 6 digit angka.';
  } else if (!String(sandiAkun ?? '').trim()) {
    return 'Sandi akun wajib diisi untuk membuat PIN pertama kali.';
  }
  if (!POLA_PIN.test(String(pinBaru ?? ''))) {
    return 'PIN baru wajib berupa 6 digit angka.';
  }
  if (String(pinBaru) !== String(konfirmasiPin ?? '')) {
    return 'Konfirmasi PIN baru tidak cocok.';
  }
  return '';
};
