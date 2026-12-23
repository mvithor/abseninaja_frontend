// Isi popover "Cara menghitung": menjelaskan hitungan yang benar-benar dipakai (dataBeranda.js dan server).
export const PENJELASAN = Object.freeze({
  hadir: {
    judul: 'Kehadiran hari ini',
    sumber: 'Presensi harian sekolah',
    teks: 'Jumlah anak yang tercatat hadir hari ini, di presensi gerbang sekolah atau absensi kelas, dibanding jumlah anak. Anak yang terlambat tetap dihitung hadir. Anak yang sekolahnya libur tidak ikut dihitung.',
  },
  tugas: {
    judul: 'Tugas tertunda',
    sumber: 'Tugas yang diberikan guru',
    teks: 'Tugas yang belum dikumpulkan dan masih bisa dikumpulkan, dijumlah dari semua anak. Yang lewat tenggat tetapi masih menerima kiriman terlambat tetap dihitung. Yang sudah ditutup atau sudah dinilai tidak.',
  },
  izin: {
    judul: 'Izin dan sakit',
    sumber: 'Pengajuan izin dan sakit',
    teks: 'Pengajuan izin atau sakit dari akun ini pada semester berjalan yang masih berstatus Menunggu.',
  },
  data: {
    judul: 'Data anak',
    sumber: 'Formulir Isi Data Anak',
    teks: 'Jumlah bagian yang sudah lengkap dari seluruh anak. Tiap anak punya 4 bagian: ekonomi, alamat, kesehatan, dan transportasi.',
  },
  anak: {
    judul: 'Kartu anak hari ini',
    sumber: 'Presensi harian, absensi kelas, dan jadwal pelajaran',
    teks: 'Status hari ini diambil dari presensi gerbang sekolah, izin yang disetujui, atau absensi kelas. Terlambat berarti waktu pindai melewati batas jam masuk sekolah, bukan jam pelajaran pertama. Sesudah absen pulang, anak yang hadir tepat waktu ditandai Pulang. Pelajaran yang sedang berlangsung ditentukan dari jadwal dan jam saat ini.',
  },
  daftarTugas: {
    judul: 'Tugas tertunda',
    sumber: 'Tugas yang diberikan guru',
    teks: 'Tugas yang belum dikumpulkan dan masih bisa dikumpulkan, diurutkan dari tenggat terdekat. Paling banyak 4 ditampilkan di sini.',
  },
  notif: {
    judul: 'Notifikasi terbaru',
    sumber: 'Notifikasi akun orang tua',
    teks: 'Empat notifikasi terbaru dari satu sekolah saja. Bila anak bersekolah di tempat yang berbeda, notifikasi dari sekolah lainnya belum tampil di sini. Titik menandai yang belum dibaca. Menekan notifikasi menandainya sudah dibaca.',
  },
  isian: {
    judul: 'Kelengkapan data',
    sumber: 'Formulir Isi Data Anak',
    teks: 'Satu bagian dihitung lengkap bila isian wajibnya sudah disimpan. Berikutnya adalah bagian pertama yang belum lengkap.',
  },
});

/** Ditambahkan hanya bila server memang memotong daftar tugas seorang anak. */
export const CATATAN_TERPOTONG = ' Hanya 50 tugas pertama tiap anak yang diperiksa, sehingga angka ditandai "+".';
