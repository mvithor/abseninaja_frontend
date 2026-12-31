// Logika murni Portal E-Wallet Murid Web (/edupay-murid) tanpa ketergantungan React,
// sehingga dapat diuji langsung dengan node:test.
// Seluruh batas & syarat keamanan disinkronkan 1:1 dengan backend (skema.js, layanan-siswa.js, layanan-transaksi.js).

import { BATAS_KANTIN, apakahQrKantin, formatRupiah } from '../admin-kantin/kantin.js';

export const KUNCI_SESI_MURID = 'edupay_murid_sesi_v1';
export const MIN_NOMINAL_BAYAR_QR = 100;
export const MAKS_NOMINAL_BAYAR_QR = 10000000;
export const PRESET_NOMINAL_BAYAR = Object.freeze([5000, 10000, 15000, 20000]);

const POLA_PIN = /^[0-9]{6}$/;
const POLA_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

export const validasiMasukMurid = ({ email, password }) => {
  const emailTrim = String(email ?? '').trim();
  const sandi = String(password ?? '');
  if (!emailTrim || !sandi) return 'Email dan sandi akun murid wajib diisi.';
  if (emailTrim.length > 255 || !POLA_EMAIL.test(emailTrim)) {
    return 'Format email akun murid tidak valid.';
  }
  return '';
};

export const sasaranBayarQrMurid = ({ siswa_id: siswaId = '', kode_qr_kantin: kodeQr, nominal, items, total_disetujui: totalDisetujui }) => {
  const prefiks = `murid:${String(siswaId || '')}:bayar-qr:${String(kodeQr || '')}`;
  if (Array.isArray(items) && items.length > 0) {
    const barang = items
      .map((it) => `${Number(it.menu_id)}x${Math.trunc(Number(it.jumlah))}`)
      .sort()
      .join(',');
    return `${prefiks}:items:${barang}:tot:${Math.trunc(Number(totalDisetujui) || 0)}`;
  }
  return `${prefiks}:nom:${Math.trunc(Number(nominal) || 0)}`;
};

export const hitungSisaDetik = (kedaluwarsaPada, now = new Date()) => {
  if (!kedaluwarsaPada) return 0;
  const ms = new Date(kedaluwarsaPada).getTime() - now.getTime();
  if (!Number.isFinite(ms) || ms <= 0) return 0;
  return Math.ceil(ms / 1000);
};

export const validasiBuatQrCpm = ({ dompet, pin, now = new Date() }) => {
  if (!dompet) return 'Dompet kantin belum aktif. Isi saldo atau atur PIN terlebih dahulu.';
  if (!dompet.is_aktif) return 'Dompet kantin sedang dinonaktifkan.';
  if (!dompet.punya_pin) return 'PIN transaksi dompet belum diatur. Atur PIN terlebih dahulu pada tab Keamanan PIN.';
  if (dompet.terkunci_sampai && new Date(dompet.terkunci_sampai).getTime() > now.getTime()) {
    return 'Dompet terkunci sementara akibat terlalu banyak percobaan PIN salah.';
  }
  if (!POLA_PIN.test(String(pin ?? ''))) {
    return 'PIN transaksi wajib berupa 6 digit angka.';
  }
  return '';
};

export const validasiBayarQrKantin = ({
  kodeQrKantin,
  kantinAktif = true,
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
  if (!kantinAktif) return 'Unit kantin sedang dinonaktifkan sehingga tidak dapat menerima pembayaran.';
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
    if (keranjang.length > BATAS_KANTIN.ITEM_BELANJA_MAX) {
      return `Daftar belanja maksimal berisi ${BATAS_KANTIN.ITEM_BELANJA_MAX} jenis menu.`;
    }
    if (
      keranjang.some(
        (it) =>
          !Number.isInteger(Number(it.jumlah)) ||
          Number(it.jumlah) < 1 ||
          Number(it.jumlah) > BATAS_KANTIN.JUMLAH_PER_ITEM_MAX,
      )
    ) {
      return `Jumlah pesanan setiap menu harus antara 1 sampai ${BATAS_KANTIN.JUMLAH_PER_ITEM_MAX}.`;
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
  if (String(catatan ?? '').trim().length > BATAS_KANTIN.CATATAN_MAX) {
    return `Catatan maksimal ${BATAS_KANTIN.CATATAN_MAX} karakter.`;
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
  const totalMenu = (keranjang || []).reduce(
    (acc, it) => acc + Math.trunc(Number(it.harga || 0)) * Math.trunc(Number(it.jumlah || 0)),
    0,
  );
  return {
    kode_qr_kantin: String(kodeQrKantin).trim(),
    pin: String(pin),
    ...(mode === 'menu'
      ? {
          items: (keranjang || []).map((it) => ({
            menu_id: Number(it.menu_id),
            jumlah: Math.trunc(Number(it.jumlah)),
          })),
          total_disetujui: totalMenu,
        }
      : { nominal: Math.trunc(Number(nominal)) }),
    idempotency_key: idempotencyKey,
    ...(teks ? { catatan: teks } : {}),
  };
};

export const validasiAturPinMurid = ({
  dompet = null,
  punyaPin = Boolean(dompet?.punya_pin),
  bisaAturPin = true,
  sandiAkun,
  pinLama,
  pinBaru,
  konfirmasiPin,
  now = new Date(),
}) => {
  if (!punyaPin && !bisaAturPin) {
    return 'Sekolah belum memiliki unit kantin aktif sehingga PIN belum dapat dibuat.';
  }
  if (dompet && dompet.is_aktif === false) {
    return 'Dompet kantin sedang dinonaktifkan sehingga PIN tidak dapat diubah.';
  }
  if (dompet?.terkunci_sampai && new Date(dompet.terkunci_sampai).getTime() > now.getTime()) {
    return 'Dompet terkunci sementara akibat batas percobaan PIN salah.';
  }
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
