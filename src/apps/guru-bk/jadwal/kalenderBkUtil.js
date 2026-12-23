// Hitungan murni kalender jadwal konseling BK, dipisah dari komponen supaya bisa diuji node --test.
// Periode yang tampil selalu satu rentang tanggal { dari, sampai } (teks "YYYY-MM-DD", tanggal sekolah) dan satu tampilan.
import {
  akhirBulan, awalBulan, awalMinggu, jumlahHari, labelTanggal, tambahHari,
} from '../tampilan/hariBk.js';

export const JAM_AWAL = 7;
export const JAM_AKHIR = 17;
export const TINGGI_JAM = 80; // tinggi satu jam di grid waktu (rancangan: garis bantu tiap 80px)
export const TINGGI_SESI_MIN = 30;

/** Rentang bawaan satu tampilan yang memuat `ymd`: satu hari, satu pekan (Senin sampai Minggu), atau satu bulan. */
export const periodeDari = (tampilan, ymd) => {
  if (tampilan === 'hari') return { dari: ymd, sampai: ymd, tampilan };
  if (tampilan === 'bulan') return { dari: awalBulan(ymd), sampai: akhirBulan(ymd), tampilan };
  const senin = awalMinggu(ymd);
  return { dari: senin, sampai: tambahHari(senin, 6), tampilan };
};

/** Tanggal acuan periode: hari ini bila ada di dalamnya, selain itu awal rentang. */
export const jangkarPeriode = ({ dari, sampai }, hariIni) => (dari <= hariIni && hariIni <= sampai ? hariIni : dari);

/** Pindah tampilan lewat tombol Minggu, Hari, Bulan, Agenda. Agenda mempertahankan rentang, kecuali rentang satu hari. */
export const gantiTampilan = (periode, tampilan, hariIni) => {
  const jangkar = jangkarPeriode(periode, hariIni);
  if (tampilan !== 'agenda') return periodeDari(tampilan, jangkar);
  const dasar = periode.dari === periode.sampai ? periodeDari('minggu', jangkar) : periode;
  return { ...dasar, tampilan };
};

/** Rentang dari pemilih tanggal: tampilan mengikuti panjangnya, kecuali sedang di Agenda. */
export const pilihRentang = (periode, dari, sampai) => {
  const hari = jumlahHari(dari, sampai);
  let tampilan = hari === 1 ? 'hari' : hari <= 7 ? 'minggu' : 'bulan';
  if (periode.tampilan === 'agenda') tampilan = 'agenda';
  return { dari, sampai, tampilan };
};

/** Sesudah menyimpan: rentang dipindah hanya bila tanggal jadwalnya ada di luar rentang yang tampil. */
export const fokusTanggal = (periode, ymd) => {
  if (periode.dari <= ymd && ymd <= periode.sampai) return periode;
  const dasar = periode.tampilan === 'agenda' ? 'minggu' : periode.tampilan;
  return { ...periodeDari(dasar, ymd), tampilan: periode.tampilan };
};

/** Semua tanggal dari `dari` sampai `sampai`. */
export const deretHari = (dari, sampai) => Array.from({ length: jumlahHari(dari, sampai) }, (_, i) => tambahHari(dari, i));

/** Petak tampilan bulan: pekan penuh mulai Senin yang menutup seluruh rentang. */
export const petakRentang = (dari, sampai) => deretHari(awalMinggu(dari), tambahHari(awalMinggu(sampai), 6));

/** "HH:mm" → menit sejak tengah malam, null bila tidak terbaca. */
export const keMenit = (jam) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(jam || ''));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

/** "09:00" → "09.00". */
export const jamTitik = (jam) => String(jam || '').replace(':', '.');

/** Posisi dan tinggi satu sesi di grid waktu, dipotong pada batas jam tampilan. */
export const posisiSesi = (jamMulai, jamSelesai) => {
  const mulai = keMenit(jamMulai);
  if (mulai == null) return null;
  const selesai = keMenit(jamSelesai) ?? mulai + 45;
  const batasAtas = JAM_AWAL * 60;
  const batasBawah = JAM_AKHIR * 60;
  const a = Math.max(mulai, batasAtas);
  const b = Math.min(Math.max(selesai, mulai + 15), batasBawah);
  if (b <= batasAtas || a >= batasBawah) return null;
  return {
    atas: ((a - batasAtas) / 60) * TINGGI_JAM,
    tinggi: Math.max(TINGGI_SESI_MIN, ((b - a) / 60) * TINGGI_JAM),
  };
};

/**
 * Lajur untuk sesi satu hari yang kotaknya bertumpang tindih: tiap sesi menempati lajur pertama yang
 * sudah kosong, dan semua sesi dalam satu rangkaian tumpang tindih berbagi jumlah lajur yang sama.
 * @returns {Map<any, { lajur: number, jumlahLajur: number }>} menurut id sesi
 */
export const lajurSesi = (daftar) => {
  const SELISIH = 0.01; // galat pembulatan: sesi yang berurutan tepat tidak dihitung bertumpang tindih
  const kotak = daftar
    .map((j) => ({ id: j.id, ...posisiSesi(j.jam_mulai, j.jam_selesai) }))
    .filter((k) => k.atas !== undefined)
    .sort((a, b) => a.atas - b.atas || b.tinggi - a.tinggi);
  const hasil = new Map();
  let rangkaian = [];
  let akhirLajur = [];
  let akhirRangkaian = 0;
  const tutup = () => {
    rangkaian.forEach(([id, lajur]) => hasil.set(id, { lajur, jumlahLajur: akhirLajur.length }));
    rangkaian = [];
    akhirLajur = [];
    akhirRangkaian = 0;
  };
  kotak.forEach((k) => {
    if (k.atas >= akhirRangkaian - SELISIH) tutup();
    let lajur = akhirLajur.findIndex((akhir) => akhir <= k.atas + SELISIH);
    if (lajur < 0) lajur = akhirLajur.length;
    akhirLajur[lajur] = k.atas + k.tinggi;
    akhirRangkaian = Math.max(akhirRangkaian, k.atas + k.tinggi);
    rangkaian.push([k.id, lajur]);
  });
  tutup();
  return hasil;
};

/**
 * Sesi berstatus "terjadwal" yang jam selesainya sudah lewat: perlu diberi hasil.
 * `sekarangMenit` memakai jam dinding sekolah, bukan jam peramban.
 */
export const sudahLewat = (jadwal, hariIni, sekarangMenit) => {
  if (jadwal?.status?.kode !== 'terjadwal') return false;
  if (!jadwal.tanggal) return false;
  if (jadwal.tanggal < hariIni) return true;
  if (jadwal.tanggal > hariIni) return false;
  const selesai = keMenit(jadwal.jam_selesai) ?? keMenit(jadwal.jam_mulai);
  return selesai != null && sekarangMenit != null && selesai <= sekarangMenit;
};

export const urutWaktu = (a, b) => `${a.tanggal}${a.jam_mulai}`.localeCompare(`${b.tanggal}${b.jam_mulai}`);

/** Semua nama murid sesi. */
export const namaMurid = (jadwal) => (jadwal.siswa || []).map((s) => s.nama).join(', ') || 'Tanpa murid';

/** Nama ringkas untuk kotak sesi: satu nama, sisanya dihitung. */
export const namaRingkas = (jadwal) => {
  const daftar = jadwal.siswa || [];
  if (!daftar.length) return 'Tanpa murid';
  return daftar.length > 1 ? `${daftar[0].nama} +${daftar.length - 1}` : daftar[0].nama;
};

/** Judul kabar sesudah status jadwal diubah. */
export const JUDUL_HASIL = {
  selesai: 'Ditandai selesai',
  tidak_hadir: 'Ditandai tidak hadir',
  dibatalkan: 'Jadwal dibatalkan',
  terjadwal: 'Dikembalikan ke Terjadwal',
};

/** "Dimas Prakoso +1, 15 Des 2026 09.00" untuk kabar sesudah jadwal berubah. */
export const ringkasanJadwal = (j) => `${namaRingkas(j)}, ${labelTanggal(j.tanggal, { tanpaHari: true })} ${jamTitik(j.jam_mulai)}`;

/** Nama tombol sesi untuk pembaca layar (rancangan jdLab). */
export const labelSesi = (jadwal, telat) =>
  `${namaMurid(jadwal)}, ${labelTanggal(jadwal.tanggal, { tanpaHari: true })} ${jamTitik(jadwal.jam_mulai)} sampai ${jamTitik(jadwal.jam_selesai)}, ${jadwal.status?.label || 'Terjadwal'}${telat ? ', belum diberi hasil' : ''}`;
