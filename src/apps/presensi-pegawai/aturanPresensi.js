// Aturan murni presensi harian pegawai: badan Masuk, kendali menurut `keadaan`, label baku, waktu zona sekolah,
// validasi koreksi, rentang riwayat, dan jeda `Retry-After`. Tanpa React, axios, dan DOM. Kontrak: operasional.MD
// backend bagian 38. Tanggal selalu 'YYYY-MM-DD' (tidak pernah dibuat lewat Date lokal, jadi tidak bergeser zona);
// timestamp dari server berupa ISO UTC dan ditampilkan di zona sekolah, bukan zona peramban.

import {
  adalahYMD, formatTanggal, geserHari, hariIniDiZona, selisihHari,
} from '../agenda-akademik/aturanAgenda.js';
import { pesanBatasKoreksi } from './presensiMulai.js';

export const TEKS_PEMANTAUAN = 'Presensi sekolah untuk pemantauan; bukan pengganti presensi PUSAKA';
// `jabatanKecil` mengikuti bentuk pendidikan sekolah ("kepala madrasah" untuk madrasah); bawaannya "kepala sekolah".
export const teksAdminTanpaData = (jabatanKecil = 'kepala sekolah') => `Kehadiran pegawai hanya dapat dilihat ${jabatanKecil}`;
export const TEKS_ADMIN_TANPA_DATA = teksAdminTanpaData();
export const PESAN_FITUR_MATI = 'Presensi belum diaktifkan di sekolah ini';
export const TEKS_BULAN_KOSONG = 'Belum ada catatan presensi pada bulan ini.';

// ---------------------------------------------------------------------------------------------
// Lokasi
// ---------------------------------------------------------------------------------------------

/** Akurasi lebih buruk dari ini diberi peringatan pada tombol "Gunakan lokasi saya sekarang" (admin). */
export const BATAS_AKURASI_BURUK_M = 100;
export const BATAS_WAKTU_LOKASI_MS = 10000;

const angkaBatas = (nilai, kecil, besar) => (
  typeof nilai === 'number' && Number.isFinite(nilai) && nilai >= kecil && nilai <= besar
);

/**
 * Badan POST /masuk. Tiga angka sah (lintang, bujur, akurasi) atau badan kosong: lokasi yang tidak lengkap atau di luar
 * batas tidak pernah dikirim sebagian dan tidak pernah menghalangi presensi. Menerima GeolocationCoordinates
 * (`latitude`, `longitude`, `accuracy`) atau bentuk kontrak (`lintang`, `bujur`, `akurasi`).
 */
export function badanMasuk(posisi) {
  const lintang = posisi?.lintang ?? posisi?.latitude;
  const bujur = posisi?.bujur ?? posisi?.longitude;
  const akurasi = posisi?.akurasi ?? posisi?.accuracy;
  if (!angkaBatas(lintang, -90, 90) || !angkaBatas(bujur, -180, 180) || !angkaBatas(akurasi, 0, Number.MAX_VALUE)) {
    return {};
  }
  return { lintang, bujur, akurasi };
}

export const adalahBadanBerlokasi = (badan) => Object.keys(badan ?? {}).length === 3;

/**
 * Server menyatakan titik sekolah belum diatur: lokasi tidak diperiksa, jadi izin lokasi tidak diminta (sama dengan ponsel,
 * operasional.MD backend 75.3). Server lama tanpa kunci itu tetap membaca lokasi.
 */
export const tanpaLokasiSekolah = (hariIni) => hariIni?.lokasi_sekolah_diatur === false;

/**
 * Tanggal hari yang sedang tampil (dari jawaban server, bukan jam perangkat) untuk badan masuk dan pulang (operasional.MD
 * backend 38.2). null untuk server tanpa `lokasi_sekolah_diatur`: ia lebih tua daripada `tanggal` dan pasti menolaknya.
 */
export const tanggalTampil = (hariIni) => (
  typeof hariIni?.lokasi_sekolah_diatur === 'boolean' && adalahYMD(hariIni.tanggal) ? hariIni.tanggal : null
);

const LABEL_LOKASI = Object.freeze({
  DALAM: 'Dalam radius sekolah',
  LUAR: 'Di luar radius sekolah',
  TIDAK_AKURAT: 'Lokasi kurang akurat',
  TIDAK_ADA: 'Lokasi tidak tersedia',
});

/** Catatan lokasi dalam bahasa baku. `null` bila belum ada catatan; tidak pernah menampilkan koordinat atau jarak. */
export function labelLokasi(hasil) {
  if (hasil === null || hasil === undefined || hasil === '') return null;
  return LABEL_LOKASI[hasil] ?? LABEL_LOKASI.TIDAK_ADA;
}

const LABEL_TANDA = Object.freeze({
  PERANGKAT_BARU: 'Perangkat baru',
});

// Presensi hasil koreksi dikirim dengan `tanda: ["TIDAK_ADA"]`. Tanda berarti peringatan, jadi "tidak ada" berarti tidak
// ada tanda: tidak ditulis, dan baris "Tanda:" tidak tampil bila tidak ada yang tersisa.
const TANDA_KOSONG = 'TIDAK_ADA';

/** Tanda dari server menjadi teks pendek; kode yang belum dikenal dibaca sebagai huruf biasa. `TIDAK_ADA` bukan tanda (null). */
export function labelTanda(tanda) {
  if (typeof tanda !== 'string' || !tanda.trim() || tanda.trim() === TANDA_KOSONG) return null;
  if (LABEL_TANDA[tanda]) return LABEL_TANDA[tanda];
  const teks = tanda.trim().replaceAll('_', ' ').toLowerCase();
  return teks.charAt(0).toUpperCase() + teks.slice(1);
}

export const daftarTanda = (tanda) => (Array.isArray(tanda) ? tanda.map(labelTanda).filter(Boolean) : []);

// ---------------------------------------------------------------------------------------------
// Status dan keadaan
// ---------------------------------------------------------------------------------------------

export const STATUS_PRESENSI = Object.freeze(['HADIR', 'TERLAMBAT', 'IZIN', 'SAKIT', 'BELUM_PRESENSI', 'LIBUR']);

const LABEL_STATUS = Object.freeze({
  HADIR: 'Hadir',
  TERLAMBAT: 'Terlambat',
  IZIN: 'Izin',
  SAKIT: 'Sakit',
  BELUM_PRESENSI: 'Belum presensi',
  LIBUR: 'Libur',
});

export function labelStatus(status) {
  if (status === null || status === undefined || status === '') return null;
  if (LABEL_STATUS[status]) return LABEL_STATUS[status];
  const teks = String(status).replaceAll('_', ' ').toLowerCase();
  return teks.charAt(0).toUpperCase() + teks.slice(1);
}

// PEG-TK1900: kunci tambahan server. Hanya boolean true dan bilangan bulat positif yang dipakai; selain itu dianggap tidak
// ada, jadi server lama tampil persis seperti sebelumnya. Satu-satunya sumber kedua label ini.
export const LABEL_TANPA_KETERANGAN = 'Tanpa keterangan';
export const LABEL_TANPA_PULANG = 'Tidak presensi pulang';
export const adalahTanpaKeterangan = (baris) => baris?.tanpa_keterangan === true;
export const adalahTanpaPulang = (baris) => baris?.tanpa_pulang === true;
export const jumlahPositif = (nilai) => (Number.isInteger(nilai) && nilai > 0 ? nilai : null);

/** Label status satu baris atau hari: "Tanpa keterangan" menggantikan "Belum presensi"; status server tidak berubah. */
export const labelStatusBaris = (baris) => (
  adalahTanpaKeterangan(baris) && (!baris.status || baris.status === 'BELUM_PRESENSI')
    ? LABEL_TANPA_KETERANGAN
    : labelStatus(baris?.status)
);

/**
 * Kunci palet tema untuk chip status (latar tipis, tepi warna utama, teks gelap). Hanya token tema yang sudah ada;
 * tidak ada warna baru. Belum presensi dan libur memakai abu-abu tema.
 */
const WARNA_STATUS = Object.freeze({
  HADIR: 'success',
  TERLAMBAT: 'warning',
  IZIN: 'info',
  SAKIT: 'info',
  BELUM_PRESENSI: 'grey',
  LIBUR: 'grey',
});
export const warnaStatus = (status) => WARNA_STATUS[status] ?? 'grey';

/**
 * Token palet tema untuk tepi, latar, dan teks chip status. Tepi kuning memakai `warning.garis` (amber utama hanya
 * 1,85:1 di atas putih); abu-abu memakai `grey.400` dan `grey.100`.
 */
export function tokenChipStatus(status) {
  const warna = warnaStatus(status);
  if (warna === 'grey') return { tepi: 'grey.400', latar: 'grey.100', teks: 'text.primary' };
  return { tepi: warna === 'warning' ? 'warning.garis' : `${warna}.main`, latar: `${warna}.light`, teks: 'text.primary' };
}

/**
 * Kendali layar "Presensi Hari Ini" menurut `keadaan` dan `status` dari GET /hari-ini. `tombol` bernilai 'MASUK',
 * 'PULANG', atau null. Keadaan yang tidak dikenal tidak membuka tombol apa pun.
 */
export function kendaliHariIni(data) {
  const keadaan = data?.keadaan;
  const status = data?.status ?? null;
  const izin = status === 'IZIN' || status === 'SAKIT';
  switch (keadaan) {
    case 'LIBUR':
      return { tombol: null, judul: 'Hari libur', keterangan: 'Tidak ada presensi pada hari libur.' };
    case 'BISA_MASUK':
      return {
        tombol: 'MASUK',
        judul: adalahTanpaKeterangan(data) ? LABEL_TANPA_KETERANGAN : 'Belum presensi masuk',
        keterangan: 'Tekan Masuk saat tiba di sekolah.',
      };
    case 'SUDAH_MASUK':
      return {
        tombol: 'PULANG',
        judul: 'Sudah masuk',
        keterangan: izin
          ? `Ada ${labelStatus(status).toLowerCase()} yang disetujui. Catatan masuk tetap bisa ditutup dengan Pulang.`
          : 'Tekan Pulang saat selesai bertugas.',
      };
    case 'SELESAI':
      return { tombol: null, judul: 'Presensi hari ini selesai', keterangan: 'Jam masuk dan jam pulang sudah tercatat.' };
    case 'IZIN':
    case 'SAKIT':
      return {
        tombol: null,
        judul: keadaan === 'IZIN' ? 'Izin disetujui' : 'Sakit disetujui',
        keterangan: 'Tidak perlu presensi pada hari ini.',
      };
    default:
      return { tombol: null, judul: 'Keadaan belum dikenal', keterangan: 'Muat ulang halaman untuk mengambil keadaan terbaru.' };
  }
}

// ---------------------------------------------------------------------------------------------
// Waktu di zona sekolah
// ---------------------------------------------------------------------------------------------

const LABEL_ZONA = Object.freeze({ 'Asia/Jakarta': 'WIB', 'Asia/Makassar': 'WITA', 'Asia/Jayapura': 'WIT' });
export const labelZona = (zona) => LABEL_ZONA[zona] ?? zona ?? '';

const POLA_HM = /^([01]\d|2[0-3]):([0-5]\d)$/;
export const adalahHM = (teks) => typeof teks === 'string' && POLA_HM.test(teks);

/** 'HH:mm' atau 'HH:mm:ss' (jam lokal sekolah dari server) menjadi 'HH:mm'; selain itu null. */
export function jamRencana(teks) {
  if (typeof teks !== 'string') return null;
  const cocok = /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/.exec(teks.trim());
  return cocok ? `${cocok[1]}:${cocok[2]}` : null;
}

/** Timestamp ISO UTC menjadi 'HH:mm' di zona sekolah. Kosong atau tidak sah menjadi null. */
export function jamDiZona(iso, zona) {
  if (typeof iso !== 'string' || !iso) return null;
  const waktu = new Date(iso);
  if (Number.isNaN(waktu.getTime())) return null;
  const bagian = new Intl.DateTimeFormat('en-GB', {
    timeZone: zona || 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(waktu);
  const ambil = (jenis) => bagian.find((b) => b.type === jenis)?.value;
  const jam = String(Number(ambil('hour')) % 24).padStart(2, '0');
  return `${jam}:${ambil('minute')}`;
}

/** Tanggal 'YYYY-MM-DD' dari timestamp ISO di zona sekolah. */
export function tanggalDiZona(iso, zona) {
  const waktu = new Date(iso);
  if (Number.isNaN(waktu.getTime())) return null;
  return hariIniDiZona(zona || 'Asia/Jakarta', waktu);
}

/** Jam sekarang di zona sekolah ('HH:mm:ss'). Dipakai untuk jam di layar dengan timer lokal, tanpa panggilan server. */
export function jamSekarangDiZona(zona, sekarang = new Date()) {
  const bagian = new Intl.DateTimeFormat('en-GB', {
    timeZone: zona || 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(sekarang);
  const ambil = (jenis) => bagian.find((b) => b.type === jenis)?.value;
  return `${String(Number(ambil('hour')) % 24).padStart(2, '0')}:${ambil('minute')}:${ambil('second')}`;
}

/** Selisih zona terhadap UTC (menit, positif di timur) pada waktu `ms`. */
export function offsetMenit(zona, ms) {
  const bagian = new Intl.DateTimeFormat('en-US', {
    timeZone: zona, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(new Date(ms));
  const angka = (jenis) => Number(bagian.find((b) => b.type === jenis).value);
  const sebagaiUtc = Date.UTC(angka('year'), angka('month') - 1, angka('day'), angka('hour') % 24, angka('minute'), angka('second'));
  return Math.round((sebagaiUtc - Math.floor(ms / 1000) * 1000) / 60000);
}

const teksOffset = (menit) => {
  const tanda = menit < 0 ? '-' : '+';
  const mutlak = Math.abs(menit);
  return `${tanda}${String(Math.floor(mutlak / 60)).padStart(2, '0')}:${String(mutlak % 60).padStart(2, '0')}`;
};

/**
 * Jam dinding sekolah ('YYYY-MM-DD' dan 'HH:mm' di `zona`) menjadi timestamp ISO DENGAN offset zona, mis.
 * '2026-12-12T07:05:00+07:00', plus waktu mutlaknya (`ms`). Null bila masukan tidak sah atau jam itu tidak ada di
 * zona tersebut (celah peralihan waktu musim panas).
 */
export function waktuKeIso(ymd, hm, zona) {
  if (!adalahYMD(ymd) || !adalahHM(hm) || !zona) return null;
  const [tahun, bulan, hari] = ymd.split('-').map(Number);
  const [jam, menit] = hm.split(':').map(Number);
  const dinding = Date.UTC(tahun, bulan - 1, hari, jam, menit, 0);
  let mutlak = dinding - offsetMenit(zona, dinding) * 60000;
  mutlak = dinding - offsetMenit(zona, mutlak) * 60000;
  const offset = offsetMenit(zona, mutlak);
  if (mutlak + offset * 60000 !== dinding) return null;
  return { iso: `${ymd}T${hm}:00${teksOffset(offset)}`, ms: mutlak };
}

// ---------------------------------------------------------------------------------------------
// Tombol Pulang
// ---------------------------------------------------------------------------------------------

const POLA_AKHIRAN_ZONA = /(Z|[+-]\d{2}:?\d{2})$/;

/** Milidetik dari `waktu_server` (bukan jam perangkat) ke jam sekolah `rencana` pada `data.tanggal`; NaN bila tidak diketahui. */
function sisaMenuju(data, rencana, detik, zonaSekolah) {
  const waktu = data?.waktu_server;
  const sekarang = typeof waktu === 'string' && POLA_AKHIRAN_ZONA.test(waktu) ? Date.parse(waktu) : NaN;
  const tujuan = rencana ? waktuKeIso(data.tanggal, rencana, data.zona || zonaSekolah || 'Asia/Jakarta')?.ms : undefined;
  return tujuan + detik * 1000 - sekarang;
}

/** Batas presensi masuk sudah lewat DAN masih BISA_MASUK: `lewat_batas` juga true saat sudah masuk, izin, atau libur. */
export const lewatBatasMasuk = (data) => data?.keadaan === 'BISA_MASUK' && data?.lewat_batas === true;

/**
 * Tombol Masuk menurut server: `boleh_masuk: false` atau batas presensi yang sudah lewat mengunci; server tanpa kedua
 * bidang itu dianggap boleh.
 * `sudahJam`: jam buka (`masuk_dibuka_pukul`) sudah lewat menurut server. `tungguMs`: sisa waktu untuk satu pemuatan
 * ulang selagi terkunci, null bila tidak diketahui atau tidak perlu.
 */
export function aturanMasuk(data, zonaSekolah) {
  const lewat = lewatBatasMasuk(data);
  const boleh = data?.boleh_masuk !== false && !lewat;
  const sisa = sisaMenuju(data, jamRencana(data?.masuk_dibuka_pukul), 0, zonaSekolah);
  return { boleh, sudahJam: sisa <= 0, tungguMs: !boleh && !lewat && sisa > 0 && data?.keadaan === 'BISA_MASUK' ? sisa : null };
}

export const PESAN_PRESENSI_BELUM_LENGKAP = 'Presensi belum dapat digunakan. Hubungi admin sekolah.';

/**
 * Kalimat saat tombol Masuk terkunci, jam berformat HH.mm seperti pesan server; null bila tombol boleh ditekan.
 * `pengaturan_lengkap: false` (titik sekolah atau jam kerja belum diisi admin) bukan soal jam buka; server lama tanpa bidang itu
 * tidak berubah.
 */
export function catatanMasuk(data, zonaSekolah) {
  const { boleh, sudahJam } = aturanMasuk(data, zonaSekolah);
  if (boleh) return null;
  // Didahulukan: tanpa pengaturan lengkap, pesan batas menyesatkan dan bertentangan dengan "jam kerja belum diatur".
  if (data?.pengaturan_lengkap === false) return PESAN_PRESENSI_BELUM_LENGKAP;
  if (lewatBatasMasuk(data)) {
    const batas = jamRencana(data.batas_presensi_pukul)?.replace(':', '.');
    return batas ? `Batas presensi masuk pukul ${batas} sudah lewat.` : 'Batas presensi masuk sudah lewat.';
  }
  const pukul = jamRencana(data?.masuk_dibuka_pukul)?.replace(':', '.');
  return pukul && !sudahJam ? `Presensi masuk dibuka pukul ${pukul}.` : 'Presensi masuk belum dibuka.';
}

/**
 * Tombol Pulang menurut server. `boleh_pulang` dipakai apa adanya. Server tanpa bidang itu: `jam_pulang` dibandingkan
 * `waktu_server` (bukan jam perangkat), kecuali ada izin atau sakit; tanpa keduanya tombol tersedia sesudah Masuk.
 * `sudahJam`: jam pulang (sampai detik) sudah lewat menurut server. `tungguMs`: sisa waktu untuk satu pemuatan ulang
 * selagi terkunci, null bila tidak diketahui atau tidak perlu. Zona: `data.zona`, lalu `zonaSekolah` (dari token).
 */
export function aturanPulang(data, zonaSekolah) {
  const rencana = jamRencana(data?.jam_pulang);
  const detik = rencana ? Number(data.jam_pulang.trim().slice(6, 8)) : 0;
  const sisa = sisaMenuju(data, rencana, detik, zonaSekolah); // NaN bila salah satu tidak diketahui
  const izin = data?.status === 'IZIN' || data?.status === 'SAKIT';
  const boleh = typeof data?.boleh_pulang === 'boolean' ? data.boleh_pulang : izin || !(sisa > 0);
  return { boleh, sudahJam: sisa <= 0, tungguMs: !boleh && sisa > 0 && data?.keadaan === 'SUDAH_MASUK' ? sisa : null };
}

/**
 * Kalimat di bawah tombol Pulang; null bila layar memakai kalimatnya sendiri (termasuk kalimat izin atau sakit yang
 * disetujui). `pemisah` mengikuti format jam layar.
 */
export function catatanPulang(data, pemisah, zonaSekolah) {
  const { boleh, sudahJam } = aturanPulang(data, zonaSekolah);
  const rencana = jamRencana(data?.jam_pulang)?.replace(':', pemisah);
  if (!boleh) return rencana && !sudahJam ? `Presensi pulang dibuka pukul ${rencana}.` : 'Presensi pulang belum dibuka.';
  const izin = data?.status === 'IZIN' || data?.status === 'SAKIT';
  return rencana && sudahJam && !izin ? `Presensi pulang sudah dibuka sejak pukul ${rencana}.` : null;
}

// ---------------------------------------------------------------------------------------------
// Koreksi kepala sekolah
// ---------------------------------------------------------------------------------------------

export const PANJANG_ALASAN_KOREKSI = Object.freeze({ min: 5, maks: 1000 });

const hitungKarakter = (teks) => Array.from(teks).length;

/** Alasan 5 sampai 1000 karakter setelah dipangkas (dihitung per karakter, bukan per unit UTF-16). */
export function validasiAlasan(alasan) {
  const bersih = String(alasan ?? '').trim();
  const jumlah = hitungKarakter(bersih);
  if (jumlah === 0) return { galat: 'Alasan wajib diisi.', alasan: bersih, jumlah };
  if (jumlah < PANJANG_ALASAN_KOREKSI.min) {
    return { galat: `Alasan minimal ${PANJANG_ALASAN_KOREKSI.min} karakter.`, alasan: bersih, jumlah };
  }
  if (jumlah > PANJANG_ALASAN_KOREKSI.maks) {
    return { galat: `Alasan maksimal ${PANJANG_ALASAN_KOREKSI.maks} karakter.`, alasan: bersih, jumlah };
  }
  return { galat: null, alasan: bersih, jumlah };
}

/**
 * Memeriksa isian koreksi dan membentuk badan POST /koreksi. Jam masuk dan pulang dibaca sebagai jam dinding sekolah
 * pada tanggal terpilih, diubah ke ISO dengan offset zona, harus urut, dan tidak boleh melewati `sekarang`. Server
 * tetap memutuskan (400 WAKTU_KOREKSI_TIDAK_SAH, 409 SEBELUM_PRESENSI_MULAI); ini hanya pemeriksaan ramah di layar.
 * `presensiMulai` = `presensi_mulai` rekap (lihat `batasKoreksi`); tidak diisi = tanpa batas bawah.
 * @returns {{ galat: object, badan: object|null }}
 */
export function validasiKoreksi({ pegawaiId, tanggal, masuk, pulang, alasan, presensiMulai }, zona, sekarang = new Date()) {
  const galat = {};
  const hariIni = hariIniDiZona(zona, sekarang);
  if (!tanggal) galat.tanggal = 'Tanggal wajib diisi.';
  else if (!adalahYMD(tanggal)) galat.tanggal = 'Tanggal tidak sah.';
  else if (tanggal > hariIni) galat.tanggal = 'Tanggal tidak boleh melewati hari ini.';
  else {
    const sebelumBatas = pesanBatasKoreksi(presensiMulai, tanggal, hariIni);
    if (sebelumBatas) galat.tanggal = sebelumBatas;
  }

  const periksaJam = (jam, nama, wajib) => {
    if (!jam) {
      if (wajib) galat[nama] = `Jam ${nama} wajib diisi.`;
      return null;
    }
    if (!adalahHM(jam)) {
      galat[nama] = `Jam ${nama} tidak sah.`;
      return null;
    }
    if (galat.tanggal) return null;
    const hasil = waktuKeIso(tanggal, jam, zona);
    if (!hasil) {
      galat[nama] = `Jam ${nama} tidak ada pada tanggal ini di zona sekolah.`;
      return null;
    }
    if (hasil.ms > sekarang.getTime()) {
      galat[nama] = `Jam ${nama} tidak boleh melewati waktu sekarang.`;
      return null;
    }
    return hasil;
  };
  const waktuMasuk = periksaJam(masuk, 'masuk', true);
  const waktuPulang = periksaJam(pulang, 'pulang', false);
  if (waktuMasuk && waktuPulang && waktuPulang.ms <= waktuMasuk.ms && !galat.pulang) {
    galat.pulang = 'Jam pulang harus sesudah jam masuk.';
  }
  const hasilAlasan = validasiAlasan(alasan);
  if (hasilAlasan.galat) galat.alasan = hasilAlasan.galat;
  if (!Number.isInteger(pegawaiId) || pegawaiId < 1) galat.pegawai = 'Pegawai belum dipilih.';

  if (Object.keys(galat).length > 0) return { galat, badan: null };
  const badan = { pegawai_id: pegawaiId, tanggal, masuk_at: waktuMasuk.iso };
  if (waktuPulang) badan.pulang_at = waktuPulang.iso;
  badan.alasan = hasilAlasan.alasan;
  return { galat, badan };
}

// ---------------------------------------------------------------------------------------------
// Rentang riwayat pegawai (kepala sekolah) dan bulan (pegawai)
// ---------------------------------------------------------------------------------------------

/** Rentang inklusif paling banyak 93 hari. */
export const HARI_RIWAYAT_MAKS = 93;
/** Rentang bawaan riwayat pegawai: 31 hari inklusif sampai hari ini. */
export const rentangBawaanRiwayat = (hariIni) => ({ dari: geserHari(hariIni, -30), sampai: hariIni });

/** @returns {{ galat: string|null }} Klien mencegah rentang lebih panjang dari 93 hari. */
export function validasiRentang(dari, sampai) {
  if (!adalahYMD(dari) || !adalahYMD(sampai)) return { galat: 'Isi tanggal awal dan tanggal akhir.' };
  if (sampai < dari) return { galat: 'Tanggal akhir tidak boleh sebelum tanggal awal.' };
  if (selisihHari(dari, sampai) + 1 > HARI_RIWAYAT_MAKS) {
    return { galat: `Rentang paling lama ${HARI_RIWAYAT_MAKS} hari.` };
  }
  return { galat: null };
}

export const adalahBulan = (teks) => typeof teks === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(teks) && !teks.startsWith('0000');

const NAMA_BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
/** '2026-12-03' menjadi '3 Des'. */
export function tanggalPendek(ymd) {
  if (!adalahYMD(ymd)) return ymd || '-';
  const [, bulan, hari] = ymd.split('-').map(Number);
  return `${hari} ${NAMA_BULAN_PENDEK[bulan - 1]}`;
}
export { formatTanggal, hariIniDiZona };

// ---------------------------------------------------------------------------------------------
// Tampilan baris
// ---------------------------------------------------------------------------------------------

/** Keterlambatan dalam teks. Nol, kosong, atau bukan angka menjadi tanda hubung. */
export function teksTerlambat(menit) {
  if (!Number.isFinite(menit) || menit <= 0) return '-';
  if (menit < 60) return `${menit} menit`;
  const jam = Math.floor(menit / 60);
  const sisa = menit % 60;
  return sisa === 0 ? `${jam} jam` : `${jam} jam ${sisa} menit`;
}

/** Baris riwayat sendiri atau rekap menjadi nilai tampilan siap pakai. */
export function barisTampilan(baris, zona) {
  return {
    status: baris?.status ?? null,
    labelStatus: labelStatusBaris(baris),
    masuk: jamDiZona(baris?.masuk_at, zona),
    pulang: jamDiZona(baris?.pulang_at, zona),
    terlambat: teksTerlambat(baris?.terlambat_menit),
    lokasi: labelLokasi(baris?.hasil_lokasi),
    tanda: daftarTanda(baris?.tanda),
    dikoreksi: Boolean(baris?.koreksi) || baris?.sumber === 'KOREKSI',
  };
}

// ---------------------------------------------------------------------------------------------
// Rekap kepala sekolah: saringan sisi klien atas data yang sudah dimuat
// ---------------------------------------------------------------------------------------------

const normalisasiCari = (teks) => String(teks ?? '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** Pilihan saringan gabungan: yang masuk, tepat waktu maupun terlambat (sama dengan angka "Pegawai hadir"). */
export const SARINGAN_MASUK = 'MASUK';
const STATUS_MASUK = ['HADIR', 'TERLAMBAT'];

/** Menyaring daftar rekap menurut kategori, status, dan potongan nama. Urutan dari server dipertahankan. */
export function saringRekap(daftar, { kategori = '', status = '', cari = '' } = {}) {
  const kunci = normalisasiCari(cari);
  return (Array.isArray(daftar) ? daftar : []).filter((baris) => (
    (!kategori || baris.kategori === kategori)
    && (!status || (status === SARINGAN_MASUK ? STATUS_MASUK.includes(baris.status) : baris.status === status))
    && (!kunci || normalisasiCari(`${baris.nama} ${baris.jabatan ?? ''}`).includes(kunci))
  ));
}

/** Kategori yang ada pada data (untuk pilihan saringan), urut abjad. */
export const daftarKategori = (daftar) => (
  [...new Set((Array.isArray(daftar) ? daftar : []).map((b) => b.kategori).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'id'))
);

export const KUNCI_RINGKASAN = Object.freeze([
  { kunci: 'total', label: 'Total pegawai' },
  { kunci: 'HADIR', label: 'Hadir' },
  { kunci: 'TERLAMBAT', label: 'Terlambat' },
  { kunci: 'IZIN', label: 'Izin' },
  { kunci: 'SAKIT', label: 'Sakit' },
  { kunci: 'BELUM_PRESENSI', label: 'Belum presensi' },
  { kunci: 'LIBUR', label: 'Libur' },
]);

/** Nilai KPI; kunci yang tidak ada di jawaban menjadi 0. */
export const nilaiRingkasan = (ringkasan) => KUNCI_RINGKASAN.map(({ kunci, label }) => (
  { kunci, label, nilai: Number.isFinite(ringkasan?.[kunci]) ? ringkasan[kunci] : 0 }
));

// ---------------------------------------------------------------------------------------------
// Jeda 429
// ---------------------------------------------------------------------------------------------

export const JEDA_BAWAAN_DETIK = 10;
export const JEDA_MAKS_DETIK = 300;

const bacaHeader = (headers, nama) => {
  if (!headers) return null;
  if (typeof headers.get === 'function') {
    const nilai = headers.get(nama);
    if (nilai !== undefined && nilai !== null) return nilai;
  }
  const entri = Object.entries(headers).find(([kunci]) => kunci.toLowerCase() === nama);
  return entri ? entri[1] : null;
};

/**
 * Jeda (milidetik) dari header `Retry-After`: bilangan detik atau tanggal HTTP. Tidak ada atau tidak terbaca memakai
 * jeda bawaan; hasil dibatasi 1 sampai 300 detik supaya tombol tidak terkunci tanpa batas.
 */
export function jedaDariRetryAfter(headers, sekarang = Date.now()) {
  const nilai = bacaHeader(headers, 'retry-after');
  let detik = JEDA_BAWAAN_DETIK;
  if (nilai !== null && nilai !== undefined && String(nilai).trim() !== '') {
    const teks = String(nilai).trim();
    if (/^\d+$/.test(teks)) detik = Number(teks);
    else {
      const tanggal = Date.parse(teks);
      if (Number.isFinite(tanggal)) detik = Math.ceil((tanggal - sekarang) / 1000);
    }
  }
  return Math.min(JEDA_MAKS_DETIK, Math.max(1, detik)) * 1000;
}
