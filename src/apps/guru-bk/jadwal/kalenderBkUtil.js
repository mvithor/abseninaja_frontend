// Hitungan murni kalender jadwal konseling BK, dipisah dari komponen supaya bisa diuji node --test.

export const JAM_AWAL = 7;
export const JAM_AKHIR = 17;
export const TINGGI_JAM = 80; // tinggi satu jam di grid waktu (prototipe: garis bantu tiap 80px)

const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const BULAN = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

/** "YYYY-MM-DD" dari Date lokal (tanpa geser zona waktu). */
export const keYMD = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** "YYYY-MM-DD" → Date lokal tengah hari, aman dari pergeseran zona waktu. */
export const dariYMD = (ymd) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(ymd || '');
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12) : null;
};

export const geserHari = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

/** Senin pada minggu tanggal ini (pekan dimulai Senin, seperti kalender sekolah). */
export const awalMinggu = (d) => {
  const x = new Date(d);
  x.setHours(12, 0, 0, 0);
  const geser = (x.getDay() + 6) % 7;
  return geserHari(x, -geser);
};

export const awalBulan = (d) => new Date(d.getFullYear(), d.getMonth(), 1, 12);

/** "HH:mm" → menit sejak tengah malam, null bila tidak terbaca. */
export const keMenit = (jam) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(jam || ''));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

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
    tinggi: Math.max(22, ((b - a) / 60) * TINGGI_JAM),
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

/** Daftar tanggal yang ditampilkan untuk satu tampilan kalender. */
export const hariTampilan = (tanggal, tampilan) => {
  if (tampilan === 'hari') return [new Date(tanggal)];
  if (tampilan === 'bulan') {
    const mulai = awalMinggu(awalBulan(tanggal));
    return Array.from({ length: 42 }, (_, i) => geserHari(mulai, i));
  }
  const senin = awalMinggu(tanggal);
  return Array.from({ length: 7 }, (_, i) => geserHari(senin, i));
};

/** Rentang tanggal yang perlu diambil dari server untuk satu tampilan. */
export const rentangTampilan = (tanggal, tampilan) => {
  if (tampilan === 'agenda') return [keYMD(tanggal), keYMD(geserHari(tanggal, 30))];
  const hari = hariTampilan(tanggal, tampilan);
  return [keYMD(hari[0]), keYMD(hari[hari.length - 1])];
};

/** Label periode pada tombol rentang, mis. "14 – 20 Des 2026" atau "Desember 2026". */
export const labelPeriode = (tanggal, tampilan) => {
  if (tampilan === 'bulan') {
    return `${['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'][tanggal.getMonth()]} ${tanggal.getFullYear()}`;
  }
  if (tampilan === 'hari') {
    return `${HARI[tanggal.getDay()]}, ${tanggal.getDate()} ${BULAN[tanggal.getMonth()]} ${tanggal.getFullYear()}`;
  }
  const [a, b] =
    tampilan === 'agenda'
      ? [new Date(tanggal), geserHari(tanggal, 30)]
      : [awalMinggu(tanggal), geserHari(awalMinggu(tanggal), 6)];
  const bulanSama = a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear();
  const kiri = bulanSama ? `${a.getDate()}` : `${a.getDate()} ${BULAN[a.getMonth()]}`;
  return `${kiri} – ${b.getDate()} ${BULAN[b.getMonth()]} ${b.getFullYear()}`;
};

/** Langkah navigasi maju/mundur satu periode. */
export const geserPeriode = (tanggal, tampilan, arah) => {
  if (tampilan === 'bulan') return new Date(tanggal.getFullYear(), tanggal.getMonth() + arah, 1, 12);
  if (tampilan === 'hari') return geserHari(tanggal, arah);
  if (tampilan === 'agenda') return geserHari(tanggal, arah * 30);
  return geserHari(tanggal, arah * 7);
};

export const labelHariPendek = (d) => HARI[d.getDay()];
export const labelBulanPendek = (d) => BULAN[d.getMonth()];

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
