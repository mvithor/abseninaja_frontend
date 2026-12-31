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

// ---------------- EduPay Pockets (Pembagian Saku Closed-Loop Internal) ----------------

export const MAKS_SAKU_AKTIF_PER_DOMPET = 6;
export const MIN_TARGET_SAKU = 1000;
export const MAKS_TARGET_SAKU = 100_000_000;
export const MIN_NOMINAL_PINDAH_SAKU = 100;
export const MAKS_NOMINAL_PINDAH_SAKU = 10_000_000;
export const PRESET_NOMINAL_SAKU = Object.freeze([5000, 10000, 25000, 50000]);

export const KATEGORI_SAKU_OPSI = Object.freeze([
  { kode: 'TABUNGAN', label: 'Tabungan', deskripsi: 'Penyisihan dana internal murid' },
  { kode: 'KOPERASI', label: 'Koperasi / ATK', deskripsi: 'Kebutuhan alat tulis dan sekolah' },
  { kode: 'KEGIATAN', label: 'Kegiatan / Study Tour', deskripsi: 'Dana kegiatan resmi dan kas kelas' },
  { kode: 'LAINNYA', label: 'Lainnya', deskripsi: 'Keperluan internal sekolah lainnya' },
]);

const KATEGORI_SAKU_SAH = new Set(KATEGORI_SAKU_OPSI.map((k) => k.kode));

const LABEL_MUTASI_SAKU = Object.freeze({
  ISI_SAKU: 'Isi ke Saku',
  TARIK_SAKU: 'Tarik ke Saku Utama',
  TUTUP_SAKU: 'Tutup Saku',
  AUTO_SWEEP_REFUND: 'Gabung Otomatis (Pengembalian)',
  TARIK_CHARGEBACK: 'Penyesuaian Koreksi',
});

export const labelKategoriSaku = (kode) => {
  const atas = String(kode || '').trim().toUpperCase();
  return KATEGORI_SAKU_OPSI.find((k) => k.kode === atas)?.label || 'Lainnya';
};

export const labelJenisMutasiSaku = (jenis) =>
  LABEL_MUTASI_SAKU[String(jenis || '').trim().toUpperCase()] || 'Perpindahan Saku';

export const sasaranPindahDanaSaku = ({ siswaId = '', sakuId, arah, nominal }) =>
  `saku:${String(siswaId || '')}:${Number(sakuId) || 0}:${String(arah || '').toUpperCase()}:${Math.trunc(Number(nominal) || 0)}`;

export const validasiSimpanSaku = ({
  namaSaku,
  kategori = 'TABUNGAN',
  targetNominal = '',
  dikunciWali = false,
  daftarSakuAktif = [],
  sakuIdDiedit = null,
  peran = 'siswa',
  dompet = null,
}) => {
  if (dompet && dompet.is_aktif === false) {
    return 'Dompet kantin sedang dinonaktifkan sehingga saku tidak dapat diubah.';
  }
  const namaBersih = String(namaSaku ?? '').trim().replace(/\s+/g, ' ');
  if (namaBersih.length < 2 || namaBersih.length > 60) {
    return 'Nama saku wajib terdiri dari 2 sampai 60 karakter.';
  }
  const kat = String(kategori ?? '').trim().toUpperCase();
  if (!KATEGORI_SAKU_SAH.has(kat)) {
    return 'Pilih kategori saku yang tersedia.';
  }
  const teksTarget = targetNominal === null || targetNominal === undefined ? '' : String(targetNominal).trim();
  if (teksTarget !== '') {
    if (!/^\d+$/.test(teksTarget)) {
      return 'Target nominal harus berupa angka bulat tanpa titik atau koma.';
    }
    const angkaTarget = Number(teksTarget);
    if (!Number.isSafeInteger(angkaTarget) || angkaTarget < MIN_TARGET_SAKU || angkaTarget > MAKS_TARGET_SAKU) {
      return `Target nominal harus di antara ${formatRupiah(MIN_TARGET_SAKU)} dan ${formatRupiah(MAKS_TARGET_SAKU)}.`;
    }
  }
  if (peran !== 'wali_utama' && dikunciWali === true) {
    return 'Hanya wali utama yang dapat mengunci saku.';
  }
  const daftar = Array.isArray(daftarSakuAktif) ? daftarSakuAktif : [];
  if (!sakuIdDiedit && daftar.length >= MAKS_SAKU_AKTIF_PER_DOMPET) {
    return `Maksimal ${MAKS_SAKU_AKTIF_PER_DOMPET} saku aktif per dompet. Tutup salah satu saku lama terlebih dahulu.`;
  }
  const namaLower = namaBersih.toLowerCase();
  const duplikat = daftar.some(
    (s) =>
      Number(s.id) !== Number(sakuIdDiedit) &&
      String(s.nama_saku ?? '').trim().replace(/\s+/g, ' ').toLowerCase() === namaLower,
  );
  if (duplikat) {
    return `Saku aktif bernama "${namaBersih}" sudah ada. Gunakan nama lain.`;
  }
  return '';
};

export const bangunPayloadSimpanSaku = ({
  namaSaku,
  kategori = 'TABUNGAN',
  targetNominal = '',
  dikunciWali,
  peran = 'siswa',
}) => {
  const teksTarget = targetNominal === null || targetNominal === undefined ? '' : String(targetNominal).trim();
  const payload = {
    nama_saku: String(namaSaku ?? '').trim().replace(/\s+/g, ' '),
    kategori: String(kategori ?? 'TABUNGAN').trim().toUpperCase(),
    target_nominal: teksTarget === '' ? null : Math.trunc(Number(teksTarget)),
  };
  if (peran === 'wali_utama' && dikunciWali !== undefined) {
    payload.dikunci_wali = Boolean(dikunciWali);
  }
  return payload;
};

export const validasiPindahDanaSaku = ({
  arah,
  nominal,
  saku,
  saldoUtama = 0,
  pin = '',
  dompet = null,
  peran = 'siswa',
  catatan = '',
  kirimUlang = false,
  now = new Date(),
}) => {
  const arahAtas = String(arah ?? '').trim().toUpperCase();
  if (arahAtas !== 'ISI_SAKU' && arahAtas !== 'TARIK_SAKU') {
    return 'Pilih arah perpindahan dana (Isi Saku atau Tarik ke Utama).';
  }
  if (!saku) return 'Pilih saku tujuan terlebih dahulu.';
  if (dompet && dompet.is_aktif === false) {
    return 'Dompet kantin sedang dinonaktifkan.';
  }
  const adalahSiswa = peran !== 'wali_utama';
  if (adalahSiswa && arahAtas === 'TARIK_SAKU' && saku.dikunci_wali) {
    return 'Saku ini dikunci oleh wali utama. Minta wali utama untuk membuka kunci atau menarik dana.';
  }
  const teksNom = String(nominal ?? '').trim();
  if (!teksNom || !/^\d+$/.test(teksNom)) {
    return 'Nominal perpindahan dana harus berupa angka bulat tanpa titik atau koma.';
  }
  const angka = Number(teksNom);
  if (!Number.isSafeInteger(angka) || angka < MIN_NOMINAL_PINDAH_SAKU || angka > MAKS_NOMINAL_PINDAH_SAKU) {
    return `Nominal perpindahan dana harus di antara ${formatRupiah(MIN_NOMINAL_PINDAH_SAKU)} dan ${formatRupiah(MAKS_NOMINAL_PINDAH_SAKU)}.`;
  }
  if (!kirimUlang) {
    if (arahAtas === 'ISI_SAKU' && angka > Number(saldoUtama || 0)) {
      return `Saldo Saku Utama (${formatRupiah(saldoUtama)}) tidak mencukupi untuk memindahkan ${formatRupiah(angka)}.`;
    }
    if (arahAtas === 'TARIK_SAKU' && angka > Number(saku.saldo || 0)) {
      return `Saldo saku (${formatRupiah(saku.saldo)}) tidak mencukupi untuk penarikan ${formatRupiah(angka)}.`;
    }
  }
  if (adalahSiswa && arahAtas === 'TARIK_SAKU') {
    if (!dompet?.punya_pin) {
      return 'PIN transaksi dompet belum diatur. Atur PIN terlebih dahulu pada tab Keamanan PIN.';
    }
    if (dompet?.terkunci_sampai && new Date(dompet.terkunci_sampai).getTime() > now.getTime()) {
      return 'Dompet terkunci sementara akibat batas percobaan PIN salah.';
    }
    if (!POLA_PIN.test(String(pin ?? ''))) {
      return 'PIN transaksi wajib berupa 6 digit angka untuk menarik dana dari saku.';
    }
  }
  if (String(catatan ?? '').trim().length > BATAS_KANTIN.CATATAN_MAX) {
    return `Catatan maksimal ${BATAS_KANTIN.CATATAN_MAX} karakter.`;
  }
  return '';
};

export const validasiTutupSaku = ({
  saku,
  pin = '',
  dompet = null,
  peran = 'siswa',
  catatan = '',
  now = new Date(),
}) => {
  if (!saku) return 'Saku tidak ditemukan.';
  if (dompet && dompet.is_aktif === false) {
    return 'Dompet kantin sedang dinonaktifkan.';
  }
  const adalahSiswa = peran !== 'wali_utama';
  if (adalahSiswa && saku.dikunci_wali) {
    return 'Saku yang dikunci wali utama tidak dapat ditutup oleh murid.';
  }
  if (adalahSiswa && Number(saku.saldo || 0) > 0) {
    if (!dompet?.punya_pin) {
      return 'PIN transaksi dompet belum diatur. Atur PIN terlebih dahulu sebelum menutup saku bersaldo.';
    }
    if (dompet?.terkunci_sampai && new Date(dompet.terkunci_sampai).getTime() > now.getTime()) {
      return 'Dompet terkunci sementara akibat batas percobaan PIN salah.';
    }
    if (!POLA_PIN.test(String(pin ?? ''))) {
      return 'PIN transaksi 6 digit wajib diisi untuk menutup saku yang masih memiliki saldo.';
    }
  }
  if (String(catatan ?? '').trim().length > BATAS_KANTIN.CATATAN_MAX) {
    return `Catatan maksimal ${BATAS_KANTIN.CATATAN_MAX} karakter.`;
  }
  return '';
};
