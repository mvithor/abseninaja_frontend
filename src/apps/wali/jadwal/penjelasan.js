// Teks "Cara menghitung" kartu Jadwal (dari rancangan, disesuaikan dengan sumber data yang dipakai).
export const PENJELASAN = Object.freeze({
  pekan: {
    judul: 'Jadwal pekan ini',
    teks: 'Jam dan mata pelajaran mengikuti jadwal kelas anak. Status hadir dan jam istirahat hanya diambil dari jadwal hari ini.',
    sumber: 'Jadwal pelajaran dan absensi kelas',
  },
  ekskul: {
    judul: 'Jadwal ekskul',
    teks: '"Berikutnya" adalah tanggal terdekat mulai hari ini yang jatuh pada hari rutin ekskul.',
    sumber: 'Jadwal ekstrakurikuler sekolah',
  },
  ujian: {
    judul: 'Jadwal ujian',
    teks: 'Ujian yang akan datang diurutkan dari tanggal terdekat. Yang tanggalnya sudah lewat pindah ke "Sudah lewat". "Tanggal perkiraan" berarti sekolah belum memastikannya.',
    sumber: 'Jadwal ujian sekolah',
  },
  kalenderUjian: {
    judul: 'Kalender ujian',
    teks: 'Tanggal bertanda berarti ada ujian yang dijadwalkan untuk kelas anak. Akhir pekan di tengah rentang ujian tidak ditandai.',
    sumber: 'Jadwal ujian sekolah',
  },
  piket: {
    judul: 'Giliran per hari',
    teks: 'Petugas piket kelas diatur per hari. Hari giliran anak diberi tanda.',
    sumber: 'Daftar piket kelas',
  },
  piketBerikutnya: {
    judul: 'Giliran berikutnya',
    teks: 'Tanggal terdekat mulai hari ini yang jatuh pada hari piket anak. Hari libur belum diperhitungkan.',
    sumber: 'Daftar piket kelas',
  },
  anggotaPiket: {
    judul: 'Petugas piket',
    teks: 'Murid yang bertugas pada hari giliran anak berikutnya.',
    sumber: 'Daftar piket kelas',
  },
});
