// Aturan murni pengumuman admin sekolah (kontrak E, beku). Tanpa React dan tanpa jaringan. Uji: aturan.test.js.
import { adalahEndpointBelumAda, klasifikasiHasilTidakPasti } from '../../../utils/hasilTidakPasti.js';

export const MAKS_JUDUL = 80;
export const MAKS_ISI = 500;
// Batas backend (src/pengumuman/aturan.js: BATAS_KELAS, BATAS_JADWAL_HARI); tidak tertulis di kontrak E.
export const MAKS_KELAS = 200;
export const MAKS_HARI_JADWAL = 365;
const HARI_MS = 86400000;

export const TUJUAN = Object.freeze([
  Object.freeze({ nilai: 'wali', label: 'Wali murid', sebutan: 'wali' }),
  Object.freeze({ nilai: 'murid', label: 'Murid', sebutan: 'murid' }),
  Object.freeze({ nilai: 'guru', label: 'Guru', sebutan: 'guru' }),
]);
export const CATATAN_PENYEBARAN = 'Pengumuman disebar ke aplikasi wali murid, murid, dan guru.';

/** Nilai `status` yang diterima server, berurutan seperti pada pilihan saringan. */
export const LABEL_STATUS = Object.freeze({
  terkirim: 'Terkirim', terjadwal: 'Terjadwal', mengirim: 'Mengirim', ditarik: 'Ditarik', dibatalkan: 'Dibatalkan',
});

export const isianAwal = () => ({
  judul: '', isi: '', tujuan: ['wali', 'murid'], cakupan: 'semua', tingkatId: '', kelasIds: [], waktu: 'sekarang', tanggal: '', jam: '',
});

// ---------------------------------------------------------------------------------------------
// Waktu dalam zona sekolah
// ---------------------------------------------------------------------------------------------

const ZONA_BAWAAN = 'Asia/Jakarta';
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

const pemformat = new Map();
function pemformatZona(zonaMasuk) {
  // `timeZone: undefined` diam-diam berarti zona mesin, jadi zona kosong dijatuhkan ke zona bawaan sekolah.
  const zona = typeof zonaMasuk === 'string' && zonaMasuk.trim() ? zonaMasuk.trim() : ZONA_BAWAAN;
  let f = pemformat.get(zona);
  if (!f) {
    const opsi = { year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' };
    try {
      f = new Intl.DateTimeFormat('en-US', { ...opsi, timeZone: zona });
    } catch {
      f = new Intl.DateTimeFormat('en-US', { ...opsi, timeZone: ZONA_BAWAAN });
    }
    pemformat.set(zona, f);
  }
  return f;
}

/** Jam dinding di zona sekolah untuk satu saat (milidetik epoch). */
function bagianWaktu(ms, zona) {
  const hasil = {};
  for (const { type, value } of pemformatZona(zona).formatToParts(new Date(ms))) {
    if (type !== 'literal') hasil[type] = Number(value);
  }
  return hasil;
}

const selisihZona = (ms, zona) => {
  const b = bagianWaktu(ms, zona);
  return Date.UTC(b.year, b.month - 1, b.day, b.hour, b.minute) - Math.floor(ms / 60000) * 60000;
};

/** "2027-01-26" + "07.00" (atau "07:00") di zona sekolah -> ISO UTC. `null` bila tidak lengkap atau tanggalnya tidak ada. */
export function keIsoSekolah(tanggal, jam, zona) {
  const t = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(tanggal ?? ''));
  const j = /^(\d{2})[:.](\d{2})(?:[:.]\d{2})?$/.exec(String(jam ?? ''));
  if (!t || !j) return null;
  const [tahun, bulan, hari] = [Number(t[1]), Number(t[2]), Number(t[3])];
  const [pukul, menit] = [Number(j[1]), Number(j[2])];
  if (pukul > 23 || menit > 59) return null;
  const dinding = Date.UTC(tahun, bulan - 1, hari, pukul, menit);
  const cek = new Date(dinding);
  if (cek.getUTCMonth() !== bulan - 1 || cek.getUTCDate() !== hari) return null;
  const kira = dinding - selisihZona(dinding, zona);
  return new Date(dinding - selisihZona(kira, zona)).toISOString();
}

const keMs = (iso) => {
  const ms = typeof iso === 'string' ? Date.parse(iso) : NaN;
  return Number.isNaN(ms) ? null : ms;
};

/** "26 Jan" (tahun ikut bila bukan tahun berjalan). */
export function formatTanggal(iso, zona, sekarang = Date.now()) {
  const ms = keMs(iso);
  if (ms === null) return '';
  const b = bagianWaktu(ms, zona);
  const dasar = `${b.day} ${BULAN[b.month - 1]}`;
  return b.year === bagianWaktu(sekarang, zona).year ? dasar : `${dasar} ${b.year}`;
}

/** "07.00" */
export function formatJam(iso, zona) {
  const ms = keMs(iso);
  if (ms === null) return '';
  const b = bagianWaktu(ms, zona);
  return `${String(b.hour).padStart(2, '0')}.${String(b.minute).padStart(2, '0')}`;
}

export const formatWaktu = (iso, zona, sekarang) => {
  const tanggal = formatTanggal(iso, zona, sekarang);
  return tanggal ? `${tanggal} pukul ${formatJam(iso, zona)}` : '';
};

/** Tanggal hari ini di zona sekolah, bentuk input date. */
export function hariIni(zona, sekarang = Date.now()) {
  const b = bagianWaktu(sekarang, zona);
  return `${b.year}-${String(b.month).padStart(2, '0')}-${String(b.day).padStart(2, '0')}`;
}

export const formatAngka = (n) => new Intl.NumberFormat('id-ID').format(Number(n) || 0);

// ---------------------------------------------------------------------------------------------
// Isian, badan permintaan, kunci idempoten
// ---------------------------------------------------------------------------------------------

const rapikanTujuan = (tujuan) => TUJUAN.map((t) => t.nilai).filter((nilai) => Array.isArray(tujuan) && tujuan.includes(nilai));
const urutId = (ids) => [...ids].sort((a, b) => String(a).localeCompare(String(b), 'en', { numeric: true }));
const adaNilai = (nilai) => nilai !== null && nilai !== undefined && nilai !== '';

/** Batas backend yang pesannya tampil begitu terlampaui, tanpa menunggu tombol kirim. */
export function galatBatas(isian, { zona = ZONA_BAWAAN, sekarang = Date.now() } = {}) {
  const galat = {};
  if (isian.cakupan === 'kelas' && isian.kelasIds?.length > MAKS_KELAS) {
    galat.kelas = `Paling banyak ${MAKS_KELAS} kelas sekali kirim. Kurangi pilihan atau pakai cakupan Semua.`;
  }
  if (isian.waktu === 'jadwal') {
    const iso = keIsoSekolah(isian.tanggal, isian.jam, zona);
    if (iso && Date.parse(iso) > sekarang + MAKS_HARI_JADWAL * HARI_MS) {
      galat.jadwal = `Jadwal paling jauh ${MAKS_HARI_JADWAL} hari dari sekarang.`;
    }
  }
  return galat;
}

/** @returns objek galat per bidang; kosong berarti sah. */
export function validasiIsian(isian, { zona = ZONA_BAWAAN, sekarang = Date.now() } = {}) {
  const galat = {};
  const judul = String(isian.judul ?? '').trim();
  const isi = String(isian.isi ?? '').trim();
  if (!judul) galat.judul = 'Judul wajib diisi.';
  else if (judul.length > MAKS_JUDUL) galat.judul = `Judul paling banyak ${MAKS_JUDUL} karakter.`;
  if (!isi) galat.isi = 'Isi pengumuman wajib diisi.';
  else if (isi.length > MAKS_ISI) galat.isi = `Isi paling banyak ${MAKS_ISI} karakter.`;
  if (rapikanTujuan(isian.tujuan).length === 0) galat.tujuan = 'Pilih minimal satu tujuan.';
  if (isian.cakupan === 'tingkat' && !adaNilai(isian.tingkatId)) galat.tingkat = 'Pilih tingkat.';
  if (isian.cakupan === 'kelas' && !(isian.kelasIds?.length > 0)) galat.kelas = 'Pilih minimal satu kelas.';
  if (isian.waktu === 'jadwal') {
    const iso = keIsoSekolah(isian.tanggal, isian.jam, zona);
    if (!iso) galat.jadwal = 'Isi tanggal dan jam pengiriman.';
    else if (Date.parse(iso) <= sekarang) galat.jadwal = 'Waktu jadwal sudah lewat. Pilih waktu yang akan datang.';
  }
  return { ...galat, ...galatBatas(isian, { zona, sekarang }) };
}

/**
 * Galat isian sebelum kirim. `ulang`: badan ini pernah dicoba tanpa kepastian. Server mencari kunci lamanya sebelum
 * menolak jadwal lampau, jadi jadwal yang sudah lewat tidak menahan percobaan ulang.
 */
export function validasiKirim(isian, { zona = ZONA_BAWAAN, sekarang = Date.now(), ulang = false } = {}) {
  const galat = validasiIsian(isian, { zona, sekarang });
  if (ulang && isian.waktu === 'jadwal' && keIsoSekolah(isian.tanggal, isian.jam, zona)) delete galat.jadwal;
  return galat;
}

/** Pilihan tingkat dan kelas sebagaimana tampil: hanya yang ada pada daftar termuat. */
export function pilihanTampil(isian, { tingkat, kelas }) {
  const ada = (daftar, id) => Array.isArray(daftar) && daftar.some((butir) => butir.id === id);
  return { tingkatId: ada(tingkat, isian.tingkatId) ? isian.tingkatId : '', kelasIds: (isian.kelasIds ?? []).filter((id) => ada(kelas, id)) };
}

/**
 * Sebelum kirim: setiap tingkat atau kelas yang akan dikirim harus ada pada daftar yang termuat, supaya tidak ada
 * sasaran yang tidak terlihat di formulir. `null` bila cocok; selain itu pesan dan `perubahan` yang membuang sisanya.
 */
export function periksaPilihan(isian, daftar) {
  const tampil = pilihanTampil(isian, daftar);
  if (isian.cakupan === 'tingkat' && adaNilai(isian.tingkatId) && tampil.tingkatId !== isian.tingkatId) {
    if (!Array.isArray(daftar.tingkat)) return { bidang: 'tingkat', perubahan: null, pesan: 'Daftar tingkat belum termuat. Coba lagi sesudah daftarnya tampil.' };
    return { bidang: 'tingkat', perubahan: { tingkatId: '' }, pesan: 'Tingkat yang dipilih tidak ada lagi di daftar. Pilih ulang.' };
  }
  if (isian.cakupan === 'kelas' && tampil.kelasIds.length !== (isian.kelasIds?.length ?? 0)) {
    if (!Array.isArray(daftar.kelas)) return { bidang: 'kelas', perubahan: null, pesan: 'Daftar kelas belum termuat. Coba lagi sesudah daftarnya tampil.' };
    return { bidang: 'kelas', perubahan: { kelasIds: tampil.kelasIds }, pesan: 'Sebagian kelas yang dipilih tidak ada lagi di daftar. Periksa pilihan lalu kirim lagi.' };
  }
  return null;
}

// Hanya elemen yang bisa difokuskan: pembungkus FormControl pemilih tanggal dan jam juga membawa aria-invalid.
const ISIAN_GALAT = 'input[aria-invalid="true"], textarea[aria-invalid="true"], [role="combobox"][aria-invalid="true"]';

/**
 * Isian yang difokuskan sesudah galat: galat pertama menurut urutan layar; bila itu sebuah kelompok, isian bergalat
 * di dalamnya.
 */
export function sasaranGalat(akar) {
  const pertama = akar?.querySelector(`${ISIAN_GALAT}, [data-galat="true"]`) ?? null;
  return pertama?.querySelector?.(ISIAN_GALAT) ?? pertama;
}

/** Badan POST /pengumuman. Urutan larik tetap supaya isian yang sama menghasilkan badan yang sama persis. */
export function bentukBadan(isian, zona = ZONA_BAWAAN) {
  const badan = {
    judul: String(isian.judul ?? '').trim(),
    isi: String(isian.isi ?? '').trim(),
    tujuan: rapikanTujuan(isian.tujuan),
    cakupan: isian.cakupan,
  };
  if (isian.cakupan === 'tingkat') badan.tingkat_id = isian.tingkatId;
  if (isian.cakupan === 'kelas') badan.kelas_id = urutId(isian.kelasIds);
  if (isian.waktu === 'jadwal') badan.jadwal_kirim_at = keIsoSekolah(isian.tanggal, isian.jam, zona);
  return badan;
}

export function kunciAcak(kripto = globalThis.crypto) {
  if (typeof kripto?.randomUUID === 'function') return kripto.randomUUID();
  return `pgm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/** Sidik 106 bit (cyrb53 dua benih) dari badan kiriman. Yang disimpan sidiknya, bukan isinya. */
export function sidikBadan(badan) {
  const teksBadan = JSON.stringify(badan);
  const cyrb53 = (benih) => {
    let a = 0xdeadbeef ^ benih;
    let b = 0x41c6ce57 ^ benih;
    for (let i = 0; i < teksBadan.length; i += 1) {
      const c = teksBadan.charCodeAt(i);
      a = Math.imul(a ^ c, 2654435761);
      b = Math.imul(b ^ c, 1597334677);
    }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  };
  return `${cyrb53(0)}-${cyrb53(1)}`;
}

/** Percobaan tanpa kepastian yang diingat paling banyak sekian; yang terlama dilupakan. */
const MAKS_PERCOBAAN = 20;

/**
 * Idempotency-Key satu per niat kirim: isian yang sama (badan yang sama persis) memakai kunci yang sama, termasuk
 * sesudah dialog ditutup atau halaman dimuat ulang; isian yang berubah mendapat kunci baru. `lepas` dipanggil sesudah
 * server menjawab berhasil, sehingga pengumuman yang sama boleh sengaja dikirim lagi. `simpanan`: `{ baca, tulis }`
 * objek sidik ke kunci; tanpanya hanya di memori.
 */
export function buatPenyimpanKunciKirim(buat = kunciAcak, simpanan = null) {
  const peta = new Map(Object.entries(simpanan?.baca() ?? {}));
  const tulis = () => simpanan?.tulis(Object.fromEntries(peta));
  return {
    untuk(badan) {
      const sidik = sidikBadan(badan);
      if (!peta.has(sidik)) {
        peta.set(sidik, buat());
        while (peta.size > MAKS_PERCOBAAN) peta.delete(peta.keys().next().value);
        tulis();
      }
      return peta.get(sidik);
    },
    /** Kiriman dengan badan ini pernah dicoba dan hasilnya belum diketahui. */
    pernah: (badan) => peta.has(sidikBadan(badan)),
    lepas(badan) {
      if (peta.delete(sidikBadan(badan))) tulis();
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Pemetaan respons
// ---------------------------------------------------------------------------------------------

const galatBentuk = () => new Error('Bentuk jawaban server tidak dikenali.');
const objek = (nilai) => nilai !== null && typeof nilai === 'object' && !Array.isArray(nilai);
const larik = (nilai) => (Array.isArray(nilai) ? nilai : []);
const angka = (nilai) => {
  const n = Number(nilai);
  return Number.isFinite(n) && n > 0 ? n : 0;
};
const teks = (nilai) => (typeof nilai === 'string' ? nilai : '');

export function bacaButir(baris) {
  if (!objek(baris) || !adaNilai(baris.id)) throw galatBentuk();
  return {
    id: baris.id,
    judul: teks(baris.judul),
    tujuan: rapikanTujuan(baris.tujuan),
    cakupan: teks(baris.cakupan),
    status: teks(baris.status),
    jadwalKirimAt: baris.jadwal_kirim_at ?? null,
    terkirimAt: baris.terkirim_at ?? null,
    dibuatAt: baris.dibuat_at ?? null,
    penerima: angka(baris.penerima),
    dibaca: angka(baris.dibaca),
  };
}

export function bacaDaftar(badan) {
  if (!Array.isArray(badan?.data)) throw galatBentuk();
  return badan.data.map(bacaButir);
}

export function bacaRincian(badan) {
  const baris = badan?.data;
  return {
    ...bacaButir(baris),
    isi: teks(baris.isi),
    tingkatId: baris.tingkat_id ?? null,
    kelas: larik(baris.kelas).map((k) => ({ id: k?.id, nama: teks(k?.nama_kelas) })),
    perTujuan: larik(baris.per_tujuan).map((p) => ({ tujuan: teks(p?.tujuan), penerima: angka(p?.penerima), dibaca: angka(p?.dibaca) })),
    bolehKirimUlangPada: baris.boleh_kirim_ulang_pada ?? null,
  };
}

/** Cacah yang benar-benar dikirim server. `Number(null)` dan `Number('')` bernilai 0, jadi keduanya ditolak. */
const cacahSah = (nilai) => (typeof nilai === 'number' || (typeof nilai === 'string' && nilai.trim() !== ''))
  && Number.isFinite(Number(nilai)) && Number(nilai) >= 0;

/** Satu halaman daftar. `meta.total` (menurut saringan yang sama) menentukan jumlah halaman. */
export function bacaHalaman(badan) {
  if (!cacahSah(badan?.meta?.total)) throw galatBentuk();
  return { butir: bacaDaftar(badan), total: Number(badan.meta.total) };
}

export function bacaDiantrekan(badan) {
  if (!cacahSah(badan?.data?.diantrekan)) throw galatBentuk();
  return Number(badan.data.diantrekan);
}

/** Jawaban POST /pengumuman: `{ data }` berisi pengumuman yang dibuat. Selain itu belum tentu terkirim. */
export function bacaTerbuat(badan) {
  if (!objek(badan?.data) || !adaNilai(badan.data.id)) throw galatBentuk();
  return badan.data;
}

/**
 * Batalkan dan tarik berhasil hanya bila server menyebut pengumuman yang sama dengan status akhirnya
 * (`{ data: { id, status } }`). Selain itu (200 kosong, `{}`, halaman perantara) hasilnya belum pasti.
 */
export function pastikanStatus(badan, id, status) {
  if (!objek(badan?.data) || String(badan.data.id) !== String(id) || badan.data.status !== status) throw galatBentuk();
}

// ---------------------------------------------------------------------------------------------
// Teks tampil
// ---------------------------------------------------------------------------------------------

export const labelTujuan = (nilai) => TUJUAN.find((t) => t.nilai === nilai)?.label ?? nilai;

export function sebutanPenerima(tujuan) {
  if (tujuan?.length === 1) return TUJUAN.find((t) => t.nilai === tujuan[0])?.sebutan ?? 'penerima';
  return 'penerima';
}

/** Judul toast mengikuti status yang dikonfirmasi server; kiriman segera berstatus awal "mengirim". */
export function judulTerbuat(status, terjadwal) {
  if (status === 'terkirim') return 'Pengumuman dikirim';
  if (status === 'terjadwal' || (!status && terjadwal)) return 'Pengumuman dijadwalkan';
  return 'Pengumuman sedang dikirim';
}

/** Keterangan status penyebaran dan jumlah pembaca pada daftar (hal 10). */
export function keteranganStatus(butir, zona, sekarang = Date.now()) {
  const sebutan = sebutanPenerima(butir.tujuan);
  const jumlah = `${formatAngka(butir.penerima)} ${sebutan}`;
  const tanggalKirim = formatTanggal(butir.terkirimAt, zona, sekarang);
  switch (butir.status) {
    case 'terjadwal': {
      const waktu = formatWaktu(butir.jadwalKirimAt, zona, sekarang);
      return `Terjadwal${waktu ? ` ${waktu}` : ''}${butir.penerima ? ` untuk ${jumlah}` : ''}.`;
    }
    case 'mengirim':
      return butir.penerima ? `Sedang dikirim ke ${jumlah}.` : 'Sedang dikirim.';
    case 'terkirim':
      return `Terkirim${tanggalKirim ? ` ${tanggalKirim}` : ''}. ${formatAngka(butir.dibaca)} dari ${jumlah} sudah membaca.`;
    case 'dibatalkan':
      return 'Dibatalkan sebelum dikirim.';
    case 'ditarik':
      return 'Ditarik dari aplikasi.';
    default:
      return 'Status tidak diketahui.';
  }
}

export const labelStatus = (status) => (Object.hasOwn(LABEL_STATUS, status) ? LABEL_STATUS[status] : 'Tidak diketahui');

/** Waktu pada daftar halaman: waktu kirim bila sudah terkirim, jadwalnya bila belum, selain itu waktu dibuat. */
export function waktuButir(butir, zona, sekarang = Date.now()) {
  let [awalan, iso] = ['Dibuat', butir.dibuatAt];
  if (butir.terkirimAt) [awalan, iso] = ['Dikirim', butir.terkirimAt];
  else if (butir.jadwalKirimAt && (butir.status === 'terjadwal' || butir.status === 'dibatalkan')) [awalan, iso] = ['Jadwal', butir.jadwalKirimAt];
  const waktu = formatWaktu(iso, zona, sekarang);
  return waktu ? `${awalan} ${waktu}` : '-';
}

export function keteranganDibaca({ status, penerima, dibaca }) {
  if (status === 'terjadwal') return 'Belum dikirim';
  if (status === 'dibatalkan') return 'Tidak dikirim';
  return penerima > 0 ? `${formatAngka(dibaca)} dari ${formatAngka(penerima)}` : '-';
}

/** Subjudul dialog rincian: status dengan tanggalnya, tanpa jumlah pembaca (ada di baris "Dibaca"). */
export function subjudulRincian(butir, zona, sekarang = Date.now()) {
  if (butir.status === 'terkirim') {
    const tanggal = formatTanggal(butir.terkirimAt, zona, sekarang);
    return tanggal ? `Terkirim ${tanggal}` : 'Terkirim';
  }
  if (butir.status === 'terjadwal') {
    const waktu = formatWaktu(butir.jadwalKirimAt, zona, sekarang);
    return waktu ? `Terjadwal ${waktu}` : 'Terjadwal';
  }
  return {
    mengirim: 'Sedang dikirim', dibatalkan: 'Dibatalkan sebelum dikirim', ditarik: 'Ditarik dari aplikasi',
  }[butir.status] ?? 'Status tidak diketahui';
}

/** "Wali murid dan murid, semua kelas". `namaTingkat`: kosong selama daftar tingkat belum termuat. */
export function tujuanRinci(butir, namaTingkat) {
  const siapa = butir.tujuan.map(labelTujuan).map((t, i) => (i === 0 ? t : t.toLowerCase()));
  const gabung = siapa.length < 3 ? siapa.join(' dan ') : `${siapa.slice(0, -1).join(', ')}, dan ${siapa.at(-1)}`;
  let cakupan = '';
  if (butir.cakupan === 'semua') cakupan = 'semua kelas';
  if (butir.cakupan === 'tingkat') cakupan = namaTingkat ? `kelas ${String(namaTingkat).replace(/^kelas\s+/i, '')}` : 'satu tingkat';
  if (butir.cakupan === 'kelas') cakupan = butir.kelas.map((k) => k.nama).filter(Boolean).join(', ') || 'kelas tertentu';
  return [gabung, cakupan].filter(Boolean).join(', ');
}

export const persenBaca = ({ penerima, dibaca }) => (penerima > 0 ? Math.min(100, Math.round((dibaca / penerima) * 100)) : 0);

/** Tombol "Kirim ulang ke yang belum membaca": kapan tampil dan kapan boleh ditekan. */
export function keadaanKirimUlang(rincian, sekarang = Date.now()) {
  const tampil = rincian.status === 'terkirim' && rincian.penerima > rincian.dibaca;
  const mulai = keMs(rincian.bolehKirimUlangPada);
  return { tampil, aktif: tampil && (mulai === null || mulai <= sekarang), mulai: mulai !== null && mulai > sekarang ? mulai : null };
}

// ---------------------------------------------------------------------------------------------
// Galat
// ---------------------------------------------------------------------------------------------

export const PESAN_BELUM_TERSEDIA = 'Data belum tersedia';

const GALAT_KODE = Object.freeze({
  ISIAN_TIDAK_SAH: { pesan: 'Ada isian yang tidak sah. Periksa judul, isi, tujuan, dan jadwal.' },
  CAKUPAN_TIDAK_COCOK: { pesan: 'Cakupan tidak cocok dengan tingkat, kelas, atau tujuan yang dipilih.', bidang: 'cakupan' },
  JADWAL_LAMPAU: { pesan: 'Waktu jadwal sudah lewat. Pilih waktu yang akan datang.', bidang: 'jadwal' },
  TANPA_PENERIMA: { pesan: 'Tidak ada penerima untuk tujuan dan cakupan ini.', bidang: 'tujuan' },
  TIDAK_DITEMUKAN: { pesan: 'Pengumuman tidak ditemukan. Periksa daftar pengumuman.', muatUlang: true },
  IDEMPOTENSI_BERBEDA: { pesan: 'Kiriman ini bentrok dengan kiriman sebelumnya. Periksa daftar pengumuman, lalu kirim lagi bila belum ada.', muatUlang: true, gantiKunci: true },
  STATUS_TIDAK_SESUAI: { pesan: 'Status pengumuman sudah berubah. Data dimuat ulang.', muatUlang: true },
  // Backend menghitung batas per hari pengiriman, bukan hari pembuatan.
  BATAS_HARIAN: { pesan: 'Batas pengumuman untuk hari pengiriman itu sudah tercapai. Jadwalkan di hari lain.' },
  TERLALU_SERING: { pesan: 'Terlalu sering. Tunggu beberapa saat, lalu coba lagi.' },
  LAYANAN_SEMENTARA: { pesan: 'Layanan sedang tidak tersedia. Coba lagi sebentar lagi.', muatUlang: true },
});

/**
 * Galat permintaan menjadi pesan layar. `aksi`: 'muat' (GET), 'kirim' (POST pengumuman, aman diulang karena kunci
 * idempoten), atau 'tindakan' (batalkan, tarik, kirim ulang).
 */
export function petaGalat(galat, aksi = 'muat') {
  const { hasilTidakPasti, status, kode } = klasifikasiHasilTidakPasti(galat);
  const dasar = { kode, status, bidang: null, muatUlang: false, gantiKunci: false, belumTersedia: false };
  if (kode && Object.hasOwn(GALAT_KODE, kode)) return { ...dasar, ...GALAT_KODE[kode] };
  // Hanya 404 penanda endpoint belum terpasang; 404 bisnis (berpesan atau berkode lain) tidak mematikan fitur.
  if (adalahEndpointBelumAda(galat)) return { ...dasar, belumTersedia: true, pesan: `${PESAN_BELUM_TERSEDIA}. Fitur ini belum ada di server yang dipakai.` };
  if (status === 403) return { ...dasar, pesan: 'Akun ini tidak berhak mengelola pengumuman.' };
  if (status === 429) return { ...dasar, pesan: GALAT_KODE.TERLALU_SERING.pesan };
  if (status !== null && status >= 400 && status < 500) return { ...dasar, pesan: 'Permintaan ditolak server. Muat ulang halaman lalu coba lagi.' };
  if (aksi === 'muat') return { ...dasar, pesan: 'Gagal memuat data. Periksa koneksi lalu coba lagi.' };
  if (!hasilTidakPasti) return { ...dasar, pesan: 'Permintaan tidak terkirim. Coba lagi.' };
  if (aksi === 'kirim') {
    return { ...dasar, muatUlang: true, pesan: 'Belum ada kepastian dari server. Coba lagi tanpa mengubah isian supaya pengumuman tidak terkirim ganda.' };
  }
  return { ...dasar, muatUlang: true, pesan: 'Belum ada kepastian dari server. Periksa status pengumuman sebelum mencoba lagi.' };
}
