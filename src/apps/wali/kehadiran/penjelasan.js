// Teks "Cara menghitung" tiap kartu Kehadiran (dari rancangan, disesuaikan dengan sumber data yang dipakai).
export const PENJELASAN = Object.freeze({
  rekap: {
    judul: 'Persen kehadiran',
    teks: 'Hari Hadir ditambah Terlambat, dibagi jumlah hari yang tercatat semester ini, lalu dibulatkan. Izin, sakit, dan tanpa keterangan tidak dihitung hadir.',
    sumber: 'Presensi harian sekolah',
  },
  perhatian: {
    judul: 'Perlu perhatian',
    teks: 'Hari tanpa keterangan, jumlah terlambat beserta hari yang paling sering, dan deret hari hadir tepat waktu.',
    sumber: 'Presensi harian semester ini',
  },
  kalender: {
    judul: 'Kalender kehadiran',
    teks: 'Tiap tanggal yang tercatat punya satu status harian. Tanggal tanpa catatan dibiarkan kosong.',
    sumber: 'Presensi harian sekolah',
  },
  hari: {
    judul: 'Rincian hari',
    teks: 'Jam masuk dan pulang diambil dari presensi harian. Status tiap pelajaran dicatat guru, jadi bisa berbeda dari status harian.',
    sumber: 'Presensi harian dan absensi kelas',
  },
  mapel: {
    judul: 'Kehadiran per mata pelajaran',
    teks: 'Pertemuan yang dihadiri dibagi pertemuan yang tercatat pada bulan yang ditampilkan kalender. Diurutkan dari persen paling rendah.',
    sumber: 'Absensi kelas oleh guru mata pelajaran',
  },
});
