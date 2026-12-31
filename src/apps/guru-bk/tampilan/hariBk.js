// Tanggal untuk tampilan BK, dihitung pada teks "YYYY-MM-DD" (tanggal sekolah) supaya zona peramban tidak
// menggesernya. Fungsi murni.

export const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const BULAN_PANJANG = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];
/** Pekan dimulai Senin, seperti kalender sekolah. */
export const HARI_PENDEK = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
export const HARI_PANJANG = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

const SEHARI = 86_400_000;

const urai = (ymd) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(ymd ?? ''));
  return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
};

const teks = (ms) => new Date(ms).toISOString().slice(0, 10);

export const tambahHari = (ymd, n) => teks(urai(ymd) + n * SEHARI);
/** 0 = Senin ... 6 = Minggu. */
export const hariKe = (ymd) => (new Date(urai(ymd)).getUTCDay() + 6) % 7;
export const awalMinggu = (ymd) => tambahHari(ymd, -hariKe(ymd));
export const awalBulan = (ymd) => `${String(ymd).slice(0, 8)}01`;
export const geserBulan = (ymd, n) => {
  const d = new Date(urai(awalBulan(ymd)));
  d.setUTCMonth(d.getUTCMonth() + n);
  return teks(d.getTime());
};
export const akhirBulan = (ymd) => tambahHari(geserBulan(ymd, 1), -1);
/** Jumlah hari dalam rentang, kedua ujung dihitung. */
export const jumlahHari = (a, b) => Math.round((urai(b) - urai(a)) / SEHARI) + 1;

/** Petak kalender satu bulan: 5 atau 6 pekan penuh mulai Senin. */
export const petakBulan = (bulan) => {
  const awal = awalBulan(bulan);
  const mulai = awalMinggu(awal);
  const pekan = Math.ceil((hariKe(awal) + Number(akhirBulan(awal).slice(8))) / 7);
  return Array.from({ length: pekan * 7 }, (_, i) => tambahHari(mulai, i));
};

/** "Senin, 14 Des 2026", atau "14 Des 2026" bila `tanpaHari`. */
export const labelTanggal = (ymd, { tanpaHari = false } = {}) => {
  const d = new Date(urai(ymd));
  const inti = `${d.getUTCDate()} ${BULAN_PENDEK[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  return tanpaHari ? inti : `${HARI_PANJANG[hariKe(ymd)]}, ${inti}`;
};

/** "14 – 20 Des 2026"; bulan atau tahun yang berbeda ditulis di kedua ujung. */
export const labelRentang = (a, b) => {
  if (a === b) return labelTanggal(a);
  const x = new Date(urai(a));
  const y = new Date(urai(b));
  const bedaTahun = x.getUTCFullYear() !== y.getUTCFullYear();
  const bedaBulan = x.getUTCMonth() !== y.getUTCMonth();
  const kiri = `${x.getUTCDate()}${bedaBulan || bedaTahun ? ` ${BULAN_PENDEK[x.getUTCMonth()]}` : ''}${bedaTahun ? ` ${x.getUTCFullYear()}` : ''}`;
  return `${kiri} – ${labelTanggal(b, { tanpaHari: true })}`;
};

/**
 * Label hari libur dari `hari_ini` pada GET /guru-bk/konteks, misal "Hari libur, Minggu 31 Jan 2027".
 * Null bila bukan libur, kalender gagal dibaca (`hari_ini` null), atau server lama tidak mengirimnya.
 */
export const labelHariLibur = (hariIni) => {
  if (hariIni?.libur !== true || urai(hariIni.tanggal) === null) return null;
  return `Hari libur, ${HARI_PANJANG[hariKe(hariIni.tanggal)]} ${labelTanggal(hariIni.tanggal, { tanpaHari: true })}`;
};

/** Pilihan cepat pemilih rentang Jadwal Konseling. */
export const pintasanJadwal = (hariIni) => {
  const besok = tambahHari(hariIni, 1);
  const senin = awalMinggu(hariIni);
  const seninDepan = tambahHari(senin, 7);
  return [
    { kunci: 'hari', label: 'Hari ini', dari: hariIni, sampai: hariIni },
    { kunci: 'besok', label: 'Besok', dari: besok, sampai: besok },
    { kunci: 'minggu', label: 'Minggu ini', dari: senin, sampai: tambahHari(senin, 6) },
    { kunci: 'pekan', label: 'Pekan depan', dari: seninDepan, sampai: tambahHari(seninDepan, 6) },
    { kunci: 'bulan', label: 'Bulan ini', dari: awalBulan(hariIni), sampai: akhirBulan(hariIni) },
  ];
};

/** Pilihan cepat pemilih rentang Jurnal Harian; "Semua tanggal" mengosongkan rentang. */
export const pintasanJurnal = (hariIni) => {
  const kemarin = tambahHari(hariIni, -1);
  return [
    { kunci: 'hari', label: 'Hari ini', dari: hariIni, sampai: hariIni },
    { kunci: 'kemarin', label: 'Kemarin', dari: kemarin, sampai: kemarin },
    { kunci: '7', label: '7 hari terakhir', dari: tambahHari(hariIni, -6), sampai: hariIni },
    { kunci: '30', label: '30 hari terakhir', dari: tambahHari(hariIni, -29), sampai: hariIni },
    { kunci: 'bulan', label: 'Bulan ini', dari: awalBulan(hariIni), sampai: hariIni },
    { kunci: 'semua', label: 'Semua tanggal', dari: null, sampai: null },
  ];
};

/** Klik tanggal di kalender: klik pertama menetapkan awal, klik kedua menetapkan akhir (ditukar bila lebih awal). */
export const pilihHari = (draf, ymd) => {
  if (!draf.menunggu || !draf.dari) return { ...draf, dari: ymd, sampai: null, menunggu: true };
  const [dari, sampai] = ymd < draf.dari ? [ymd, draf.dari] : [draf.dari, ymd];
  return { ...draf, dari, sampai, menunggu: false };
};
