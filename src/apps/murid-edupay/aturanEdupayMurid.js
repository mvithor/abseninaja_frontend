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

export const sasaranBayarQrMurid = ({
  siswa_id: siswaId = '',
  kode_qr_kantin: kodeQr,
  nominal,
  items,
  total_disetujui: totalDisetujui,
  sumber_saku_id: sumberSakuId = null,
}) => {
  const prefiks = `murid:${String(siswaId || '')}:bayar-qr:${String(kodeQr || '')}`;
  const sufSaku = sumberSakuId ? `:saku:${Number(sumberSakuId)}` : '';
  if (Array.isArray(items) && items.length > 0) {
    const barang = items
      .map((it) => `${Number(it.menu_id)}x${Math.trunc(Number(it.jumlah))}`)
      .sort()
      .join(',');
    return `${prefiks}:items:${barang}:tot:${Math.trunc(Number(totalDisetujui) || 0)}${sufSaku}`;
  }
  return `${prefiks}:nom:${Math.trunc(Number(nominal) || 0)}${sufSaku}`;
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
  jenisUnit = 'KANTIN',
  sumberSaku = null,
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

  const adalahKoperasi = String(jenisUnit || 'KANTIN').trim().toUpperCase() === 'KOPERASI';
  if (sumberSaku) {
    if (!adalahKoperasi) {
      return 'Pembayaran memakai Saku Koperasi hanya dapat digunakan pada unit Koperasi Sekolah.';
    }
    if (String(sumberSaku.kategori || '').toUpperCase() !== 'KOPERASI') {
      return 'Hanya saku berkategori Koperasi yang dapat digunakan sebagai sumber pembayaran unit Koperasi.';
    }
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

  if (!kirimUlang) {
    if (sumberSaku) {
      if (Number(sumberSaku.saldo || 0) < total) {
        return `Saldo Saku Koperasi (${formatRupiah(sumberSaku.saldo)}) tidak mencukupi pembayaran (${formatRupiah(total)}).`;
      }
    } else if (Number(dompet.saldo) < total) {
      return `Saldo dompet (${formatRupiah(dompet.saldo)}) tidak mencukupi pembayaran (${formatRupiah(total)}).`;
    }
  }
  if (!kirimUlang && !adalahKoperasi && sisaLimit !== null && total > sisaLimit) {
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
  sumberSakuId = null,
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
    ...(sumberSakuId ? { sumber_saku_id: Number(sumberSakuId) } : {}),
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

// ---------------- Tahap 2-4: Koperasi Sekolah, Kegiatan Resmi Sekolah, Tabungan Akhir Semester ----------------

export const labelJenisUnit = (jenis) =>
  String(jenis || 'KANTIN').trim().toUpperCase() === 'KOPERASI' ? 'Koperasi Sekolah' : 'Kantin';

export const JENIS_KEGIATAN_OPSI = Object.freeze([
  { kode: 'STUDY_TOUR', label: 'Study Tour / Kunjungan' },
  { kode: 'KAS_KELAS', label: 'Kas Kelas Resmi' },
  { kode: 'KEGIATAN_LAINNYA', label: 'Kegiatan Sekolah Lainnya' },
]);

export const DAFTAR_BANK_OUTBOUND_OPSI = Object.freeze([
  { kode: 'BCA', label: 'Bank Central Asia (BCA)' },
  { kode: 'BNI', label: 'Bank Negara Indonesia (BNI)' },
  { kode: 'BRI', label: 'Bank Rakyat Indonesia (BRI)' },
  { kode: 'MANDIRI', label: 'Bank Mandiri' },
  { kode: 'BSI', label: 'Bank Syariah Indonesia (BSI)' },
  { kode: 'PERMATA', label: 'Bank Permata' },
  { kode: 'CIMB', label: 'CIMB Niaga' },
  { kode: 'BTN', label: 'Bank Tabungan Negara (BTN)' },
]);

const KODE_BANK_OUTBOUND_SAH = new Set(DAFTAR_BANK_OUTBOUND_OPSI.map((b) => b.kode));
const JENIS_KEGIATAN_SAH = new Set(JENIS_KEGIATAN_OPSI.map((j) => j.kode));
export const MIN_NOMINAL_KEGIATAN = 1000;
export const MAKS_NOMINAL_KEGIATAN = 50_000_000;
export const MAKS_NOMINAL_PENCAIRAN_KEGIATAN = 500_000_000;

export const labelJenisKegiatan = (kode) => {
  const atas = String(kode || '').trim().toUpperCase();
  return JENIS_KEGIATAN_OPSI.find((j) => j.kode === atas)?.label || 'Kegiatan Sekolah Lainnya';
};

export const sasaranBayarKegiatan = ({ siswaId = '', kegiatanId, sumberSakuId = null }) =>
  `kegiatan:${String(siswaId || '')}:${Number(kegiatanId) || 0}:saku:${Number(sumberSakuId) || 0}`;

export const sasaranPencairanKegiatan = ({ kegiatanId, nominal, nomorRekening }) =>
  `pcr-keg:${Number(kegiatanId) || 0}:${Math.trunc(Number(nominal) || 0)}:${String(nomorRekening || '').replace(/\D/g, '')}`;

export const sasaranCairTabunganSemester = ({ siswaId = '', sakuId, kodeBank, nomorRekening }) =>
  `cair-tabungan:${String(siswaId || '')}:${Number(sakuId) || 0}:${String(kodeBank || '').toUpperCase()}:${String(nomorRekening || '').replace(/\D/g, '')}`;

export const validasiBuatKegiatan = ({
  nama_kegiatan,
  jenis_kegiatan = 'KEGIATAN_LAINNYA',
  kelas_id = '',
  nominal_tagihan,
  batas_bayar = '',
  catatan = '',
}) => {
  const nama = String(nama_kegiatan ?? '').trim();
  if (nama.length < 3 || nama.length > 120) {
    return 'Nama kegiatan wajib terdiri dari 3 sampai 120 karakter.';
  }
  const jenis = String(jenis_kegiatan ?? '').trim().toUpperCase();
  if (!JENIS_KEGIATAN_SAH.has(jenis)) {
    return 'Pilih jenis kegiatan yang valid.';
  }
  if (kelas_id !== '' && kelas_id !== null && kelas_id !== undefined) {
    const kId = Number(kelas_id);
    if (!Number.isInteger(kId) || kId <= 0) {
      return 'Kelas sasaran tidak valid.';
    }
  }
  const teksNom = String(nominal_tagihan ?? '').trim();
  if (!teksNom || !/^\d+$/.test(teksNom)) {
    return 'Nominal tagihan kegiatan harus berupa angka bulat rupiah.';
  }
  const angka = Number(teksNom);
  if (!Number.isSafeInteger(angka) || angka < MIN_NOMINAL_KEGIATAN || angka > MAKS_NOMINAL_KEGIATAN) {
    return `Nominal tagihan kegiatan harus di antara ${formatRupiah(MIN_NOMINAL_KEGIATAN)} dan ${formatRupiah(MAKS_NOMINAL_KEGIATAN)}.`;
  }
  if (batas_bayar) {
    const tBatas = new Date(batas_bayar).getTime();
    if (Number.isNaN(tBatas)) {
      return 'Format batas waktu pembayaran kegiatan tidak valid.';
    }
  }
  if (String(catatan ?? '').trim().length > BATAS_KANTIN.CATATAN_MAX) {
    return `Catatan maksimal ${BATAS_KANTIN.CATATAN_MAX} karakter.`;
  }
  return '';
};

export const validasiBayarKegiatan = ({
  kegiatan,
  dompet,
  sumberSaku = null,
  peran = 'siswa',
  pin = '',
  catatan = '',
  kirimUlang = false,
  now = new Date(),
}) => {
  if (!kegiatan) return 'Program kegiatan tidak ditemukan.';
  if (kegiatan.status !== 'AKTIF') return 'Program kegiatan sudah ditutup dan tidak menerima pembayaran lagi.';
  if (kegiatan.sudah_bayar) return 'Tagihan kegiatan ini sudah lunas dibayar.';
  if (kegiatan.batas_bayar && new Date(kegiatan.batas_bayar).getTime() < now.getTime()) {
    return 'Batas waktu pembayaran kegiatan telah berakhir.';
  }
  if (!dompet) return 'Dompet kantin belum aktif.';
  if (dompet.is_aktif === false) return 'Dompet kantin sedang dinonaktifkan.';
  if (sumberSaku && String(sumberSaku.kategori || '').toUpperCase() !== 'KEGIATAN') {
    return 'Hanya saku berkategori Kegiatan / Study Tour yang dapat dipakai membayar tagihan kegiatan sekolah.';
  }
  const nominal = Number(kegiatan.nominal_tagihan || 0);
  if (!kirimUlang) {
    if (sumberSaku) {
      if (Number(sumberSaku.saldo || 0) < nominal) {
        return `Saldo Saku Kegiatan (${formatRupiah(sumberSaku.saldo)}) tidak mencukupi tagihan (${formatRupiah(nominal)}).`;
      }
    } else if (Number(dompet.saldo || 0) < nominal) {
      return `Saldo Saku Utama (${formatRupiah(dompet.saldo)}) tidak mencukupi tagihan (${formatRupiah(nominal)}).`;
    }
  }
  const adalahSiswa = peran !== 'wali_utama';
  if (adalahSiswa) {
    if (!dompet.punya_pin) return 'PIN transaksi dompet belum diatur. Atur PIN terlebih dahulu pada tab Keamanan PIN.';
    if (dompet.terkunci_sampai && new Date(dompet.terkunci_sampai).getTime() > now.getTime()) {
      return 'Dompet terkunci sementara akibat batas percobaan PIN salah.';
    }
    if (!POLA_PIN.test(String(pin ?? ''))) {
      return 'PIN transaksi wajib berupa 6 digit angka.';
    }
  }
  if (String(catatan ?? '').trim().length > BATAS_KANTIN.CATATAN_MAX) {
    return `Catatan maksimal ${BATAS_KANTIN.CATATAN_MAX} karakter.`;
  }
  return '';
};

export const validasiAjukanPencairanKegiatan = ({
  kegiatan,
  nominal,
  kode_bank,
  nomor_rekening,
  nama_pemilik_rekening,
  catatan = '',
  kirimUlang = false,
}) => {
  if (!kegiatan) return 'Program kegiatan tidak ditemukan.';
  const teksNom = String(nominal ?? '').trim();
  if (!teksNom || !/^\d+$/.test(teksNom)) {
    return 'Nominal pencairan harus berupa angka bulat rupiah.';
  }
  const angka = Number(teksNom);
  if (!Number.isSafeInteger(angka) || angka < 1000 || angka > MAKS_NOMINAL_PENCAIRAN_KEGIATAN) {
    return `Nominal pencairan kegiatan harus di antara Rp 1.000 dan ${formatRupiah(MAKS_NOMINAL_PENCAIRAN_KEGIATAN)}.`;
  }
  if (!kirimUlang && angka > Number(kegiatan.saldo_terkumpul || 0)) {
    return `Nominal pencairan melebihi saldo terkumpul kegiatan (${formatRupiah(kegiatan.saldo_terkumpul)}).`;
  }
  const bankAtas = String(kode_bank ?? '').trim().toUpperCase();
  if (!KODE_BANK_OUTBOUND_SAH.has(bankAtas)) return 'Pilih bank tujuan rekening resmi sekolah yang didukung.';
  const rekDigit = String(nomor_rekening ?? '').replace(/\D/g, '');
  if (rekDigit.length < 6 || rekDigit.length > 25) {
    return 'Nomor rekening resmi sekolah harus terdiri dari 6 sampai 25 digit angka.';
  }
  const nama = String(nama_pemilik_rekening ?? '').trim();
  if (nama.length < 3 || nama.length > 150) {
    return 'Nama pemilik rekening sekolah wajib diisi (3 sampai 150 karakter).';
  }
  if (String(catatan ?? '').trim().length > BATAS_KANTIN.CATATAN_MAX) {
    return `Catatan maksimal ${BATAS_KANTIN.CATATAN_MAX} karakter.`;
  }
  return '';
};

export const validasiPutuskanPencairanKegiatan = ({ keputusan, bukti_transfer = '', alasan_tolak = '' }) => {
  const kep = String(keputusan ?? '').trim().toUpperCase();
  if (kep !== 'SETUJUI' && kep !== 'TOLAK') return 'Pilih keputusan SETUJUI atau TOLAK.';
  if (kep === 'SETUJUI') {
    const bukti = String(bukti_transfer ?? '').trim();
    if (bukti.length < 3 || bukti.length > 150) {
      return 'Nomor bukti transfer ke rekening sekolah wajib diisi (3 sampai 150 karakter).';
    }
  } else {
    const alasan = String(alasan_tolak ?? '').trim();
    if (alasan.length < 5 || alasan.length > 500) {
      return 'Alasan penolakan minimal 5 karakter.';
    }
  }
  return '';
};

export const validasiPengaturanJendelaTabungan = ({ mulai = '', selesai = '', catatan = '' }) => {
  if (mulai && selesai) {
    const tMulai = new Date(mulai).getTime();
    const tSelesai = new Date(selesai).getTime();
    if (Number.isNaN(tMulai) || Number.isNaN(tSelesai)) {
      return 'Format tanggal jendela pencairan tabungan tidak valid.';
    }
    if (tSelesai <= tMulai) {
      return 'Waktu selesai jendela pencairan tabungan harus lebih lambat daripada waktu mulai.';
    }
  }
  if (String(catatan ?? '').trim().length > 300) {
    return 'Catatan jendela pencairan maksimal 300 karakter.';
  }
  return '';
};

export const validasiCairkanTabunganSemester = ({
  jendela,
  saku,
  dompet,
  kode_bank,
  nomor_rekening,
  nama_pemilik_rekening,
  biayaTransfer = 2500,
  catatan = '',
  kirimUlang = false,
}) => {
  if (!jendela?.terbuka_sekarang) {
    return 'Jendela pencairan tabungan akhir semester belum dibuka oleh sekolah.';
  }
  if (dompet && dompet.is_aktif === false) {
    return 'Dompet kantin sedang dinonaktifkan.';
  }
  if (!saku || String(saku.kategori || '').toUpperCase() !== 'TABUNGAN') {
    return 'Hanya saku berkategori Tabungan yang dapat dicairkan melalui jendela akhir semester.';
  }
  const saldo = Number(saku.saldo || 0);
  if (!kirimUlang && saldo <= Number(biayaTransfer)) {
    return `Saldo Saku Tabungan (${formatRupiah(saldo)}) harus lebih besar dari biaya transfer bank (${formatRupiah(biayaTransfer)}).`;
  }
  const bankAtas = String(kode_bank ?? '').trim().toUpperCase();
  if (!KODE_BANK_OUTBOUND_SAH.has(bankAtas)) return 'Pilih bank tujuan rekening wali yang didukung.';
  const rekDigit = String(nomor_rekening ?? '').replace(/\D/g, '');
  if (rekDigit.length < 6 || rekDigit.length > 25) {
    return 'Nomor rekening wali harus terdiri dari 6 sampai 25 digit angka.';
  }
  const nama = String(nama_pemilik_rekening ?? '').trim();
  if (nama.length < 3 || nama.length > 150) {
    return 'Nama pemilik rekening wali wajib diisi (3 sampai 150 karakter).';
  }
  if (String(catatan ?? '').trim().length > BATAS_KANTIN.CATATAN_MAX) {
    return `Catatan maksimal ${BATAS_KANTIN.CATATAN_MAX} karakter.`;
  }
  return '';
};

// ---------------- Operasional Polish: Ambang Saldo Menipis & Ringkasan Bulanan ----------------

export const MAKS_AMBANG_SALDO_MENIPIS = 1_000_000;

export const validasiAmbangSaldoMenipis = (nilai) => {
  const teks = String(nilai ?? '').trim();
  if (teks === '') return 'Masukkan nominal ambang peringatan (0 untuk menonaktifkan).';
  if (!/^\d+$/.test(teks)) return 'Ambang peringatan saldo menipis harus berupa angka bulat rupiah.';
  const angka = Number(teks);
  if (!Number.isSafeInteger(angka) || angka < 0 || angka > MAKS_AMBANG_SALDO_MENIPIS) {
    return `Ambang peringatan saldo menipis harus antara Rp 0 dan ${formatRupiah(MAKS_AMBANG_SALDO_MENIPIS)}.`;
  }
  return '';
};

export const validasiBulanRingkasan = (bulan) => {
  if (bulan === null || bulan === undefined || String(bulan).trim() === '') return '';
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(bulan).trim())) {
    return 'Format bulan harus YYYY-MM (contoh: 2026-12).';
  }
  return '';
};

const NAMA_BULAN_ID = Object.freeze([
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
]);

export const formatLabelBulan = (bulan) => {
  const cocok = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(String(bulan || '').trim());
  if (!cocok) return String(bulan || '-');
  return `${NAMA_BULAN_ID[Number(cocok[2]) - 1]} ${cocok[1]}`;
};

export const bulanSaatIni = (now = new Date()) => {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
};
