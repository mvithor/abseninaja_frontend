// Naskah Kebijakan Privasi, disalin apa adanya dari naskah hukum final. Jangan menyunting kalimatnya di sini tanpa
// naskah baru; salinan pembandingnya `naskah-diharapkan.md` (diuji di src/utils/halamanPrivasi.test.js).
// `**teks**` = huruf tebal. Id bagian adalah jangkar tautan: jangan diganti walau judul atau nomornya berubah.

/** Tanggal mulai berlaku. Ganti di sini saja saat naik produksi. */
export const BERLAKU = '31 Desember 2026';

export const JUDUL = 'Kebijakan Privasi Abseninaja';
export const PERUSAHAAN = '**PT Wiyata Kompetensia Teknologi**';

export const BAGIAN = [
  {
    id: 'pendahuluan',
    judul: '1. Pendahuluan',
    isi: [
      { p: 'PT Wiyata Kompetensia Teknologi ("Abseninaja", "Kami", atau "Perusahaan") menghormati dan melindungi privasi setiap pengguna. Kebijakan ini menjelaskan Data Pribadi yang Kami proses, tujuan dan dasar pemrosesannya, pihak yang menerimanya, masa simpannya, dan hak Anda.' },
      { p: 'Abseninaja adalah platform administrasi pendidikan yang meliputi kehadiran, data akademik dan penilaian, perizinan, prestasi, ekstrakurikuler, jurnal pembelajaran, bimbingan dan konseling, administrasi kurikulum, pendaftaran murid baru, serta pembayaran kantin melalui EduPay.' },
      { p: 'Kebijakan ini berlaku untuk aplikasi Android Abseninaja, portal web, dan situs abseninaja.com, bagi siswa, orang tua atau wali, guru, tenaga kependidikan, administrator sekolah, kepala sekolah, administrator pusat Abseninaja, pedagang atau pengelola kantin, pengelola keuangan sekolah, Guru Mandiri, serta pengunjung situs.' },
      { p: 'Kami berpedoman pada Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP) beserta peraturan pelaksanaannya dan peraturan lain yang berlaku di Indonesia. Dengan menggunakan layanan Abseninaja, pengguna dianggap telah memperoleh informasi mengenai praktik pemrosesan Data Pribadi dalam kebijakan ini. Persetujuan yang secara hukum diperlukan tetap diperoleh melalui mekanisme persetujuan yang sesuai.' },
    ],
  },
  {
    id: 'identitas-pengelola',
    judul: '2. Identitas pengelola',
    isi: [
      {
        tabel: {
          kepala: ['Keterangan', 'Isi'],
          baris: [
            ['Nama perusahaan', 'PT Wiyata Kompetensia Teknologi'],
            ['Nama layanan', 'Abseninaja'],
            ['Alamat', 'Jl. Pendidikan, Gang Makam, RT 007, RW 003, Wonodadi Utara, Gading Rejo, KAB. Pringsewu, Lampung, 35772'],
            ['Situs', 'https://abseninaja.com'],
            ['Email privasi', 'halo@abseninaja.com'],
            ['Telepon', '+62 895-0631-0124'],
          ],
        },
      },
    ],
  },
  {
    id: 'istilah',
    judul: '3. Istilah',
    isi: [
      {
        ul: [
          '**Data Pribadi**: data tentang orang perseorangan yang teridentifikasi atau dapat diidentifikasi, secara langsung maupun tidak langsung.',
          '**Subjek Data Pribadi**: orang yang data pribadinya diproses.',
          '**Pengendali Data Pribadi**: pihak yang menentukan tujuan dan memegang kendali atas pemrosesan.',
          '**Prosesor Data Pribadi**: pihak yang memproses data atas nama Pengendali.',
          '**Sekolah**: lembaga pendidikan yang menggunakan layanan Abseninaja.',
          '**Pemrosesan**: pemerolehan, pengumpulan, penyimpanan, pengolahan, analisis, penampilan, pengiriman, pengungkapan, penghapusan, dan pemusnahan data.',
        ],
      },
    ],
  },
  {
    id: 'penanggung-jawab',
    judul: '4. Siapa yang bertanggung jawab atas data',
    isi: [
      { id: 'sekolah-pengendali', h3: '4.1 Sekolah sebagai Pengendali' },
      { p: 'Untuk data siswa, orang tua atau wali, guru, tenaga kependidikan, dan data pendidikan yang dikelola atas tujuan dan instruksi sekolah, sekolah bertindak sebagai Pengendali Data Pribadi. Sekolah bertanggung jawab untuk:' },
      {
        ul: [
          'menentukan tujuan, dasar pemrosesan, dan jenis data yang diperlukan;',
          'memastikan data yang diberikan kepada Abseninaja diperoleh secara sah;',
          'memperoleh persetujuan orang tua atau wali bila diwajibkan dan menyimpan buktinya;',
          'menentukan pihak di lingkungan sekolah yang berwenang mengakses data;',
          'memproses permintaan akses, perbaikan, dan penghapusan data sesuai kewenangannya.',
        ],
      },
      { id: 'abseninaja-prosesor', h3: '4.2 Abseninaja sebagai Prosesor' },
      { p: 'Saat memproses data pendidikan atas nama sekolah, Abseninaja bertindak sebagai Prosesor Data Pribadi. Abseninaja memproses data sesuai instruksi sekolah, menjaga kerahasiaan dan keamanannya, membatasi akses sesuai kewenangan, membantu sekolah memenuhi kewajiban pelindungan data, tidak memakai data sekolah untuk tujuan lain tanpa dasar yang sah, serta menghapus atau mengembalikan data sesuai perjanjian.' },
      { id: 'abseninaja-pengendali', h3: '4.3 Abseninaja sebagai Pengendali' },
      { p: 'Abseninaja bertindak sebagai Pengendali untuk data yang diproses demi kepentingan Perusahaan sendiri, yaitu data pengunjung situs dan calon pelanggan, hubungan pelanggan, administrasi layanan, keamanan sistem, dan pemenuhan kewajiban hukum.' },
      { id: 'guru-mandiri', h3: '4.4 Guru Mandiri' },
      { p: 'Guru yang memakai layanan tanpa melalui sekolah terdaftar bertanggung jawab memastikan ia berhak memasukkan data siswanya. Abseninaja memproses data siswa tersebut atas nama guru yang bersangkutan.' },
      { id: 'mitra', h3: '4.5 Mitra pembayaran dan teknologi' },
      { p: 'Untuk EduPay dan penyedia teknologi pihak ketiga, pembagian tanggung jawab pemrosesan ditentukan berdasarkan fungsi, perjanjian, dan kewenangan masing-masing pihak.' },
    ],
  },
  {
    id: 'data-diproses',
    judul: '5. Data yang kami proses',
    isi: [
      { p: 'Jenis data yang diproses bergantung pada fitur yang dipakai sekolah dan peran pengguna.' },
      { id: 'data-siswa', h3: '5.1 Siswa' },
      {
        ul: [
          'Nama lengkap, Nomor Induk Siswa Nasional (NISN), tempat dan tanggal lahir, serta jenis kelamin.',
          'Kelas dan jenjang, alamat atau domisili, dan asal sekolah.',
          'Nomor telepon atau email, serta data orang tua atau wali.',
          'Foto profil dan dokumen yang diunggah.',
          'Data akun, dengan kata sandi yang disimpan dalam bentuk acak (hash).',
        ],
      },
      { id: 'data-wali', h3: '5.2 Orang tua atau wali' },
      {
        ul: [
          'Nama ayah, ibu, atau wali, dan hubungannya dengan siswa.',
          'Nomor WhatsApp atau email.',
          'Pekerjaan dan pendidikan terakhir.',
          'Data akun bila memiliki akun Abseninaja.',
        ],
      },
      { id: 'data-guru', h3: '5.3 Guru dan tenaga kependidikan' },
      {
        ul: [
          'Nama, NIP, NUPTK, atau identitas kepegawaian lain, tempat dan tanggal lahir, jenis kelamin, alamat, telepon, email, dan foto.',
          'Jabatan, peran, mata pelajaran, dan jadwal.',
          'Presensi, perizinan, kegiatan pembelajaran, dan dokumen kerja seperti perangkat ajar.',
          'Data akun.',
        ],
      },
      { id: 'data-kantin', h3: '5.4 Pedagang dan pengelola kantin' },
      {
        ul: [
          'Nama, nama toko atau usaha, kontak, dan data akun.',
          'Saldo, riwayat transaksi, dan pencairan.',
          'Rekening atau tujuan pencairan bila pencairan dilakukan melalui penyedia jasa pembayaran.',
        ],
      },
      { id: 'data-pendidikan', h3: '5.5 Data pendidikan dan kehadiran' },
      {
        ul: [
          'Jadwal, kelas, dan mata pelajaran.',
          'Kehadiran, termasuk waktu pindai masuk dan pulang, kehadiran per mata pelajaran, dan statusnya.',
          'Perizinan, termasuk alasan izin atau sakit dan lampirannya (misalnya surat dokter).',
          'Nilai, tugas, jawaban dan berkas tugas, serta hasil penilaian.',
          'Prestasi, sertifikat, ekstrakurikuler, dan Praktik Kerja Lapangan (PKL), termasuk kontak pembimbing di mitra industri.',
          'Jurnal pembelajaran, perangkat ajar, dan dokumen kurikulum.',
          'Catatan bimbingan dan konseling.',
        ],
      },
      { id: 'data-kesehatan', h3: '5.6 Data kesehatan dan keadaan keluarga' },
      { p: 'Data kesehatan dan data anak termasuk Data Pribadi yang bersifat spesifik. Data berikut diproses hanya bila fitur terkait dipakai dan diakses hanya oleh pihak sekolah yang berwenang:' },
      {
        ul: [
          'golongan darah, kondisi kesehatan, dan alergi yang diisi wali;',
          'keterangan dan lampiran izin sakit;',
          'rentang penghasilan keluarga, bantuan pendidikan atau sosial (KIP, PKH, KKS), dan jumlah tanggungan;',
          'desa atau kecamatan tempat tinggal, jarak dan waktu tempuh, moda transportasi, serta kepemilikan SIM.',
        ],
      },
      { id: 'pengaduan-bk', h3: '5.7 Pengaduan BK dari aplikasi siswa' },
      {
        ul: [
          'Siswa dapat mengirim pengaduan kepada Guru BK sekolahnya. Datanya berupa isi pengaduan dan balasan lanjutan, kategori, urgensi, keterangan lokasi kejadian bila diisi, dan tingkat kelas bila siswa memilih menyertakannya.',
          'Isi pengaduan dapat memuat informasi kesehatan, termasuk kesehatan mental.',
          'Identitas pengirim tidak disimpan bersama pengaduan. Akun siswa dipakai untuk menentukan sekolah dan membatasi jumlah kiriman, dan log server tetap mencatat bahwa sebuah akun mengakses aplikasi pada suatu waktu.',
          'Kode tiket disimpan di ponsel. Bila kode hilang, pengaduan tidak bisa dibuka lagi dari aplikasi siswa.',
          'Pengaduan dipakai untuk ditindaklanjuti Guru BK sekolah dan tidak dibagikan kepada pihak lain.',
          'Pengaduan tidak ikut terhapus saat akun dihapus karena tidak terikat akun. Pengaduan disimpan selama sekolah memakai layanan dan dapat dihapus atas permintaan sekolah atau dengan menyebut kode tiket.',
        ],
      },
      { id: 'pendaftaran-murid-baru', h3: '5.8 Pendaftaran murid baru' },
      { p: 'Bila sekolah membuka pendaftaran melalui Abseninaja, Kami memproses:' },
      {
        ul: [
          'data calon siswa: nama, NIK, nomor Kartu Keluarga (KK), NISN, nomor KIP, tempat dan tanggal lahir, jenis kelamin, alamat, asal sekolah, dan data prestasi;',
          'data ayah dan ibu: nama, NIK, tempat dan tanggal lahir, pendidikan, pekerjaan, dan nomor WhatsApp;',
          'dokumen: pas foto, KK, ijazah, dan sertifikat;',
          'data akun pendaftaran dan data perangkat untuk notifikasi.',
        ],
      },
      { p: 'Data ini dipakai untuk seleksi dan administrasi penerimaan murid baru oleh panitia sekolah.' },
      { id: 'lokasi', h3: '5.9 Lokasi (hanya guru dan staf)' },
      { p: '**Siswa dan orang tua atau wali tidak diminta lokasi.** Bila sekolah memakai presensi pegawai:' },
      {
        ul: [
          'lokasi presisi dan perkiraan diminta dari guru dan staf melalui aplikasi Android atau peramban di portal web;',
          'lokasi diambil hanya saat pegawai menekan Masuk atau Pulang, ketika aplikasi atau halaman terbuka. Tidak ada pelacakan di latar belakang;',
          'pada presensi masuk, lokasi dipakai untuk memeriksa apakah pegawai berada di dalam radius sekolah. Lokasi tiruan ditolak oleh aplikasi Android;',
          'koordinat pegawai tidak disimpan. Dari presensi masuk hanya disimpan hasil pemeriksaan, jarak ke titik sekolah (dibulatkan ke 10 meter), dan akurasi. Lokasi saat pulang tidak disimpan;',
          'admin sekolah menetapkan titik sekolah, radius, dan jam kerja. Koordinat titik sekolah disimpan.',
        ],
      },
      { p: 'Data presensi juga memuat jam masuk dan pulang, status, menit terlambat, sumber, tanda (misalnya perangkat baru), dan pengenal perangkat. Data ini dapat dilihat pegawai yang bersangkutan, kepala sekolah (termasuk untuk mengoreksi), dan pengelola platform yang berwenang.' },
      { id: 'edupay', h3: '5.10 EduPay' },
      { p: 'Bila sekolah mengaktifkan EduPay, Kami memproses identitas pengguna dan pedagang, saldo, riwayat pengisian saldo, pembelian, pengembalian dana, pencairan, serta waktu dan nominal transaksi untuk menjalankan, merekonsiliasi, dan menyelesaikan kendala pembayaran.' },
      {
        ul: [
          'PIN transaksi disimpan dalam bentuk acak (hash).',
          'Pengisian saldo dan pencairan secara daring menggunakan penyedia jasa pembayaran (payment gateway) yang berizin di Indonesia. Data yang diperlukan untuk transaksi, termasuk rekening tujuan pencairan pedagang, diteruskan kepada penyedia tersebut dan diproses juga menurut kebijakan privasinya.',
          'Kami tidak meminta atau menyimpan kata sandi maupun PIN perbankan Anda.',
        ],
      },
      { id: 'perangkat-ajar-ai', h3: '5.11 Penyusunan perangkat ajar berbantuan kecerdasan buatan (AI)' },
      { p: 'Bila fitur ini tersedia untuk sekolah atau akun Anda:' },
      {
        ul: [
          'isian dan bahan yang Anda berikan untuk menyusun perangkat ajar dapat diteruskan kepada penyedia API AI pihak ketiga, yang dapat berada di luar Indonesia;',
          'pengiriman dibatasi pada informasi yang diperlukan untuk menyusun perangkat ajar;',
          'mohon tidak memasukkan data pribadi siswa;',
          'hasil yang dibuat AI adalah draf yang perlu ditinjau dan disesuaikan oleh guru sebelum digunakan;',
          'keterangan tentang penyedia API dapat diminta melalui halo@abseninaja.com.',
        ],
      },
      { id: 'data-perangkat', h3: '5.12 Data perangkat dan teknis' },
      { p: 'Dikumpulkan secara otomatis saat layanan dipakai:' },
      {
        ul: [
          'pengenal perangkat (Android ID), model, sistem operasi, versi aplikasi, dan token notifikasi;',
          'alamat IP, waktu dan riwayat masuk, serta jejak audit perubahan data;',
          'data galat dan kinerja (lihat bagian 13).',
        ],
      },
      { p: 'Portal web menyimpan data sesi masuk di peramban (cookie atau penyimpanan lokal) agar pengguna tidak perlu masuk berulang kali. Data ini tidak dipakai untuk iklan atau pelacakan lintas situs. Aplikasi Android menyimpan token sesi di penyimpanan aman perangkat.' },
      { id: 'pengunjung-situs', h3: '5.13 Pengunjung situs dan calon pelanggan' },
      { p: 'Bila Anda mengisi formulir di situs (permintaan demo, kerja sama, akun Guru Mandiri, atau afiliator), Kami memproses isian seperti nama, jabatan, sekolah atau instansi, kota, jumlah siswa, mata pelajaran, email, nomor WhatsApp, dan pesan untuk menghubungi dan menindaklanjuti permintaan Anda. Isian dikirim melalui formulir situs atau melalui WhatsApp Anda sendiri, disimpan selama diperlukan untuk tindak lanjut, dan dapat dihapus atas permintaan Anda.' },
      { id: 'data-tidak-dikumpulkan', h3: '5.14 Data yang tidak kami kumpulkan' },
      {
        ul: [
          'Daftar kontak, SMS, log panggilan, dan rekaman mikrofon.',
          'Data biometrik seperti pengenalan wajah atau sidik jari.',
          'Lokasi siswa dan orang tua atau wali.',
        ],
      },
    ],
  },
  {
    id: 'sumber-data',
    judul: '6. Sumber data',
    isi: [
      {
        ul: [
          'Sekolah, melalui admin, guru, dan panitia, termasuk dalam pendaftaran murid baru.',
          'Pengguna sendiri, saat mengisi data, mengunggah berkas, dan memakai fitur.',
          'Orang tua atau wali.',
          'Pedagang dan pengelola kantin.',
          'Perangkat pengguna, sesuai izin yang diberikan.',
          'Penyedia jasa pembayaran (status transaksi) dan penyedia API AI (draf perangkat ajar).',
        ],
      },
    ],
  },
  {
    id: 'tujuan-dasar',
    judul: '7. Tujuan dan dasar pemrosesan',
    isi: [
      { p: 'Kami memproses Data Pribadi untuk:' },
      {
        ul: [
          'menyediakan, mengoperasikan, dan mengembangkan fitur layanan;',
          'mengelola akun dan autentikasi;',
          'menyelenggarakan administrasi kehadiran, akademik, penilaian, prestasi, ekstrakurikuler, PKL, dan jurnal pembelajaran;',
          'mendukung perizinan serta bimbingan dan konseling;',
          'mengelola kurikulum dan perangkat ajar, termasuk penyusunan perangkat ajar berbantuan AI;',
          'menyelenggarakan penerimaan murid baru;',
          'menyelenggarakan transaksi EduPay;',
          'mengirim pemberitahuan dan pengumuman sekolah;',
          'memberi dukungan teknis, menjaga keandalan dan keamanan, serta mencegah penyalahgunaan dan kecurangan;',
          'menindaklanjuti permintaan calon pelanggan;',
          'memenuhi kewajiban hukum dan menyelesaikan sengketa.',
        ],
      },
      { p: 'Dasar pemrosesan ditentukan menurut tujuan dan kedudukan masing-masing pihak, yaitu persetujuan yang sah, pelaksanaan perjanjian, pemenuhan kewajiban hukum, pelaksanaan tugas untuk kepentingan umum atau kewenangan yang sah, atau kepentingan sah lainnya sesuai peraturan perundang-undangan.' },
    ],
  },
  {
    id: 'pemrosesan-otomatis',
    judul: '8. Pemrosesan otomatis dan analisis pembelajaran',
    isi: [
      {
        ul: [
          'Sebagian status kehadiran ditetapkan otomatis, misalnya "tanpa keterangan" bila tidak ada catatan hadir sampai batas waktu. Sekolah dapat memeriksa dan mengoreksinya.',
          'Abseninaja menyajikan rekapitulasi dan analisis, misalnya dasbor analisis pembelajaran, skor perilaku, dan profil kesiapan PKL, sebagai alat bantu guru dan sekolah. Keputusan tetap berada pada pendidik.',
          'Analisis tidak dipakai untuk iklan atau penawaran komersial.',
          'Keberatan terhadap hasil pemrosesan otomatis dapat disampaikan melalui sekolah atau halo@abseninaja.com.',
        ],
      },
    ],
  },
  {
    id: 'data-anak',
    judul: '9. Data anak',
    isi: [
      { p: 'Banyak pengguna Abseninaja belum berusia 18 tahun. Pemrosesan data anak mengutamakan kepentingan terbaik bagi anak.' },
      {
        ul: [
          'Akun siswa dibuat oleh sekolah. Pendaftaran murid baru hendaknya diisi oleh atau bersama orang tua atau wali.',
          'Sekolah wajib memperoleh persetujuan orang tua atau wali sebelum data anak diproses, memastikan persetujuan benar berasal dari orang tua atau wali yang berwenang, dan menyimpan buktinya.',
          'Akses terhadap data siswa dibatasi sesuai kewenangan.',
          'Tidak ada iklan dalam aplikasi, tidak ada pemrofilan komersial, dan data siswa tidak dijual.',
          'Orang tua atau wali dapat menggunakan hak atas data atas nama anaknya.',
        ],
      },
    ],
  },
  {
    id: 'izin-perangkat',
    judul: '10. Izin pada perangkat',
    isi: [
      {
        tabel: {
          kepala: ['Izin', 'Dipakai untuk', 'Siapa'],
          baris: [
            ['Notifikasi', 'Pemberitahuan sekolah dan aktivitas', 'Semua pengguna'],
            ['Kamera', 'Memindai kode QR', 'Sesuai fitur'],
            ['Foto dan berkas', 'Memilih dan mengunggah foto profil, lampiran izin, dan berkas tugas atau dokumen', 'Sesuai fitur'],
            ['Lokasi', 'Presensi masuk dan pulang', 'Guru dan staf saja'],
            ['Internet dan jaringan', 'Terhubung ke layanan', 'Semua pengguna'],
          ],
        },
      },
      { p: 'Izin dapat diatur atau dicabut di pengaturan perangkat. Fitur yang memerlukan izin tersebut mungkin tidak dapat digunakan setelah izin dicabut.' },
      { p: 'Untuk memindai kode QR, aplikasi Android memakai Google ML Kit. Gambar kamera diproses di ponsel dan tidak dikirim. Pustaka ini mengirim data diagnostik dan pemakaian ke Google, yaitu model perangkat, versi sistem operasi, nama dan versi aplikasi, ID per pemasangan, metrik kinerja, konfigurasi pemindaian, jenis kejadian, dan kode galat.' },
    ],
  },
  {
    id: 'pengungkapan',
    judul: '11. Pengungkapan kepada pihak lain',
    isi: [
      { p: 'Abseninaja tidak menjual Data Pribadi. Data dibagikan secara terbatas, sepanjang diperlukan dan memiliki dasar yang sah, kepada:' },
      {
        tabel: {
          kepala: ['Penerima', 'Data', 'Untuk apa', 'Tempat pemrosesan'],
          baris: [
            ['Personel sekolah yang berwenang', 'Data sesuai tugasnya', 'Layanan pendidikan', 'Indonesia'],
            ['Penyedia server dan basis data', 'Data layanan', 'Hosting dan pencadangan', 'Indonesia (Jakarta)'],
            ['Cloudinary', 'Foto dan berkas yang diunggah', 'Penyimpanan berkas', 'Luar Indonesia'],
            ['Google (Firebase Cloud Messaging)', 'Token perangkat dan isi notifikasi, yang dapat memuat nama siswa dan keterangan singkat', 'Mengirim notifikasi', 'Luar Indonesia'],
            ['Google (ML Kit)', 'Data diagnostik dan pemakaian pemindai QR, sebagaimana diuraikan pada bagian 10', 'Diagnostik dan analisis pemakaian pustaka pemindai', 'Luar Indonesia'],
            ['Sentry', 'Data galat dan kinerja yang sudah disaring', 'Keandalan aplikasi', 'Amerika Serikat'],
            ['Netlify', 'Alamat IP dan data permintaan saat membuka situs atau portal', 'Hosting web', 'Luar Indonesia'],
            ['Google Fonts', 'Alamat IP peramban', 'Menampilkan huruf pada web', 'Luar Indonesia'],
            ['Penyedia jasa pembayaran', 'Data transaksi dan rekening tujuan pencairan', 'EduPay', 'Sesuai penyedia'],
            ['Penyedia API AI', 'Isian dan bahan untuk menyusun perangkat ajar', 'Penyusunan perangkat ajar', 'Dapat di luar Indonesia'],
            ['Pihak berwenang', 'Data yang diwajibkan', 'Perintah atau kewajiban hukum', 'Indonesia'],
          ],
        },
      },
      { p: 'Bila pengguna menekan tombol WhatsApp, percakapan berlangsung di layanan WhatsApp atas tindakan pengguna sendiri. Pada halaman verifikasi dokumen, siapa pun yang memegang nomor verifikasi dapat melihat jenis, judul, sekolah, periode, waktu terbit, penerbit, dan status dokumen tersebut.' },
    ],
  },
  {
    id: 'transfer-luar-negeri',
    judul: '12. Transfer ke luar Indonesia',
    isi: [
      { p: 'Server dan basis data utama berada di Indonesia. Sebagian pemrosesan dilakukan di luar Indonesia oleh penyedia pada bagian 11. Transfer dilakukan sesuai UU PDP, yaitu dengan memastikan negara tujuan memiliki tingkat pelindungan yang setara atau lebih tinggi, terdapat pelindungan yang memadai dan mengikat, atau dengan persetujuan Subjek Data Pribadi.' },
    ],
  },
  {
    id: 'sentry',
    judul: '13. Pemantauan galat dan kinerja (Sentry)',
    isi: [
      { p: 'Aplikasi Android dan portal web memakai Sentry untuk mendeteksi galat dan mengukur kecepatan layar serta permintaan ke server. Data ini tidak dipakai untuk iklan atau melacak pengguna. Data diproses di Amerika Serikat berdasarkan perjanjian pemrosesan data.' },
      {
        ul: [
          'Yang dikirim: jenis dan pesan galat yang sudah disaring, jejak tumpukan, ID sekolah, peran, ID pengguna berupa angka atau UUID, versi aplikasi, sistem operasi dan model perangkat, kode galat, pola rute atau layar, metode dan status HTTP, serta jenis dan lama proses.',
          'Kami menyaring data sebelum dikirim agar nama, email, nomor telepon, NISN, NIK, kata sandi, PIN, token, cookie, isi permintaan dan jawaban server, isi notifikasi, catatan izin atau kesehatan, lampiran, dan koordinat lokasi tidak ikut dikirim.',
          'Rekaman layar, tangkapan layar, profiling, dan log konsol dimatikan. Layar pengaduan BK di aplikasi siswa tidak diukur.',
        ],
      },
    ],
  },
  {
    id: 'penyimpanan',
    judul: '14. Penyimpanan dan masa simpan',
    isi: [
      {
        ul: [
          'Data layanan disimpan pada server di Indonesia, dengan pencadangan sesuai kebijakan operasional. Berkas unggahan disimpan pada penyedia penyimpanan berkas (bagian 11).',
          'Data disimpan selama diperlukan untuk layanan sekolah, sesuai perjanjian kerja sama dan ketentuan kearsipan yang berlaku.',
          'Data presensi pegawai tidak dihapus otomatis dan disimpan selama data sekolah ada. Pengaduan BK mengikuti bagian 5.7.',
          'Bila kerja sama berakhir, sekolah dapat meminta salinan datanya paling lambat 30 hari kalender setelah layanan berakhir, dengan cara serah terima yang diatur dalam perjanjian. Setelah serah terima dikonfirmasi, salinan operasional dihapus sesuai ketentuan retensi.',
          'Data yang wajib disimpan menurut peraturan, untuk penyelesaian sengketa, atau kewajiban sah lain tetap disimpan selama diperlukan. Salinan cadangan dihapus sesuai siklus cadangan.',
        ],
      },
    ],
  },
  {
    id: 'penghapusan',
    judul: '15. Penghapusan akun dan data',
    isi: [
      { p: 'Akun di aplikasi dibuat oleh sekolah. Untuk meminta penghapusan akun atau data:' },
      {
        ol: [
          'Sampaikan kepada admin sekolah, atau kirim email ke halo@abseninaja.com dengan menyebut nama, sekolah, dan peran.',
          'Identitas dan kewenangan pemohon diverifikasi.',
          'Akun dinonaktifkan dan notifikasi dihentikan.',
          'Data yang tidak wajib disimpan dihapus. Catatan yang wajib dipertahankan, misalnya riwayat kehadiran, presensi pegawai, dan jejak audit, dapat tetap disimpan, dan akun yang terkait hanya dinonaktifkan.',
          'Permintaan ditindaklanjuti sesuai tenggat yang diatur peraturan perundang-undangan dan hasilnya diberitahukan kepada pemohon.',
        ],
      },
    ],
  },
  {
    id: 'keamanan',
    judul: '16. Keamanan',
    isi: [
      { p: 'Kami menerapkan langkah teknis dan organisatoris, antara lain:' },
      {
        ul: [
          'enkripsi saat data dikirim (HTTPS);',
          'kata sandi dan PIN disimpan dalam bentuk acak (hash);',
          'pembatasan akses menurut peran dan pemisahan data antarsekolah;',
          'pembatasan percobaan masuk;',
          'jejak audit, pencadangan data, serta prosedur penanganan dan pemulihan insiden.',
        ],
      },
      { p: 'Tidak ada sistem yang sepenuhnya bebas risiko. Pengguna wajib menjaga kerahasiaan kata sandi dan PIN.' },
    ],
  },
  {
    id: 'kegagalan-pelindungan',
    judul: '17. Kegagalan pelindungan data',
    isi: [
      { p: 'Bila terjadi kegagalan pelindungan Data Pribadi, Kami mengidentifikasi dan menilai insiden, menghentikan akses yang tidak sah, mengamankan sistem, menelusuri penyebab, dan memulihkan layanan. Pemberitahuan tertulis disampaikan kepada Subjek Data Pribadi dan lembaga yang berwenang paling lambat 3 x 24 jam sesuai UU PDP, memuat data yang terdampak, waktu dan cara kejadian, serta upaya penanganannya. Sebagai Prosesor, Abseninaja segera memberi tahu sekolah yang terdampak.' },
    ],
  },
  {
    id: 'hak',
    judul: '18. Hak Anda',
    isi: [
      { p: 'Sesuai ketentuan peraturan perundang-undangan, Anda berhak:' },
      {
        ul: [
          'memperoleh informasi tentang pihak yang memproses data, tujuan, dan penggunaannya;',
          'melengkapi, memperbarui, dan memperbaiki data yang tidak akurat;',
          'mengakses dan memperoleh salinan data;',
          'mengakhiri pemrosesan, menghapus, atau memusnahkan data;',
          'menarik kembali persetujuan;',
          'mengajukan keberatan atas keputusan yang hanya didasarkan pada pemrosesan otomatis dan berdampak signifikan;',
          'membatasi atau menunda pemrosesan;',
          'meminta pemindahan data dalam bentuk yang sesuai ketentuan;',
          'mengajukan pengaduan.',
        ],
      },
      { p: 'Permintaan atas data yang dikelola sekolah disampaikan melalui administrator sekolah, dan Abseninaja membantu menindaklanjutinya. Permintaan atas data yang dikendalikan Abseninaja disampaikan ke halo@abseninaja.com. Setiap permintaan diverifikasi sebelum ditindaklanjuti.' },
    ],
  },
  {
    id: 'perubahan',
    judul: '19. Perubahan kebijakan',
    isi: [
      { p: 'Kebijakan ini dapat diperbarui bila layanan, sistem, pemrosesan data, atau peraturan berubah. Perubahan diumumkan melalui situs atau media komunikasi lain. Bila perubahan menyangkut tujuan atau dasar pemrosesan yang memerlukan persetujuan baru, persetujuan diminta sesuai ketentuan.' },
    ],
  },
  {
    id: 'kontak',
    judul: '20. Kontak dan pengaduan',
    isi: [
      { p: '**PT Wiyata Kompetensia Teknologi (Abseninaja)**' },
      { p: 'Jl. Pendidikan, Gang Makam, RT 007, RW 003, Wonodadi Utara, Gading Rejo, KAB. Pringsewu, Lampung, 35772' },
      { p: 'Email: halo@abseninaja.com' },
      { p: 'Telepon: +62 895-0631-0124' },
      { p: 'Situs: https://abseninaja.com' },
    ],
  },
];
