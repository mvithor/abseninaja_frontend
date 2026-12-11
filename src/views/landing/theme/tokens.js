import { endpointValid } from '../lib/endpoint.js';

// Satu sumber nilai gaya landing Absenin Aja.
// Sumber kebenaran: desain kanvas (gen/common.py, gen/mobile.py, Sistem-Desain v3).
// Nilai yang sama dengan tema aplikasi (src/theme/DefaultColors.jsx):
//   brand = primary.main, yellow = primary.about, brandDark = secondary.main.
// Bila berbeda dari tema, nilai desain di sini yang menang.
//
// Catatan sx MUI: angka pada properti spasi dan radius dikalikan skala tema
// (padding 2 = 16px, borderRadius 12 = 48px). Karena itu semua spasi dan
// radius di sini ditulis sebagai string 'NNpx'.

export const font = {
  family: "'Poppins', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  // Dimuat hanya oleh LandingLayout, bukan index.html.
  href: 'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap',
};

export const colors = {
  brand: '#5E5CE6',
  brandHover: '#4B49CF',
  brand100: '#E7E7FD',
  brand700: '#3C3AAB',
  brandDark: '#2F327D',
  brandDeep: '#2A2C6E',
  accent: '#4B49CF',
  yellow: '#FFAB00',
  yellowHover: '#F29F00',
  yellowInk: '#2C1F00',

  ink: '#101828',
  body: '#475467',
  // Desain: #667085. Digelapkan sedikit karena di seksi tint (gradasi lembut)
  // #667085 hanya 4,37:1; #626D80 mencapai 4,59:1 di titik tergelap dan 5,23:1 di putih.
  muted: '#626D80',
  disabled: '#98A2B3',
  disabledBg: '#EAECF0',

  border: '#E4E7EC',
  borderSoft: '#EEF0F5',
  outline: '#D9DCF5',
  tint: '#EEF0FF',
  tintSoft: '#F3F3FE',
  surface: '#F8F8FF',
  kartuTint: '#F4F5FF', // kartu langkah dan layar ponsel peraga (Beranda)
  kartuTintGaris: '#DFE2FB', // tepi kartu tint dan kotak angka peraga
  white: '#FFFFFF',

  onDark: '#C9CBE6',
  onDarkSoft: '#D5D7F2',
  onDarkTerang: '#E6E7FB', // langkah di kartu gradasi (jalur akun, F4)
  onDarkLine: 'rgba(255,255,255,0.18)',
  glass: 'rgba(255,255,255,0.08)',
  glassLine: 'rgba(255,255,255,0.22)',
  glassHover: 'rgba(255,255,255,0.12)', // hover tombol garis terang di latar gelap
  garisTerang: 'rgba(255,255,255,0.7)', // garis tombol garis terang di latar gelap
  tabGelapHover: 'rgba(47,50,125,0.35)', // hover tab pada bar tab gradasi
  tabGelapJumlah: 'rgba(47,50,125,0.45)', // lencana jumlah tab tidak aktif
  scrim: 'rgba(23,22,58,0.5)',
  // Tombol geser bar tab (F8): kaca di atas gradasi merek.
  panahBg: 'rgba(255,255,255,0.16)',
  panahBgHover: 'rgba(255,255,255,0.26)',
  panahBgOff: 'rgba(255,255,255,0.06)',
  panahGaris: 'rgba(255,255,255,0.4)',

  // Latar kaca lebih tipis dan garis kaca (kartu Sebelum, F1) serta penanda daftar.
  glassTipis: 'rgba(255,255,255,0.05)',
  glassIkon: 'rgba(255,255,255,0.14)', // lingkaran ikon butir "Sebelum" (F4)
  glassGaris: 'rgba(255,255,255,0.14)',
  penandaDaftar: '#7B7FC9', // butir daftar di kartu Sebelum

  // Halaman dalam (F2): kartu kaca di bagian gelap perbandingan, strip lembut.
  glassSangatTipis: 'rgba(255,255,255,0.06)', // kartu "Jalan sendiri"
  garisKaca: 'rgba(255,255,255,0.2)', // tepi kartu dan tabel kaca
  garisKacaAksen: 'rgba(255,255,255,0.28)', // tepi kartu gradasi di latar gelap
  penandaTidak: '#9EA1D6', // ikon "tidak ada" pada tabel perbandingan
  kartuLembut: '#F5F5FC', // strip bawah panel jenis sekolah

  // Status berhasil (ikon centang). Selalu berdampingan dengan label teks.
  success: '#12B76A',

  // Formulir (F3): kolom isian dan status galat. Galat selalu disertai teks
  // pesan dan ikon; warna tidak berdiri sendiri. #B42318 di putih 6,5:1.
  field: '#F9FAFB', // latar kolom isian
  galat: '#B42318', // teks pesan galat
  galatGaris: '#D92D20', // tepi kolom bergalat
  galatBg: '#FEF3F2', // latar banner galat kirim
  galatBgGaris: '#FECDCA', // tepi banner galat kirim
  glassPromo: 'rgba(255,255,255,0.14)', // kotak hitung mundur kartu promo
  garisPromo: 'rgba(255,255,255,0.3)', // tepi kotak hitung mundur

  // Halaman Bukti (F5): kartu sekolah peraga di latar gelap (garis putus tanda
  // logo belum ada) dan kotak ikonnya.
  garisPutusKaca: 'rgba(255,255,255,0.4)',
  glassKotak: 'rgba(255,255,255,0.16)',

  // Halaman Blog (F7): kotak gambar kaca di kartu artikel utama (latar gelap).
  kacaGambar: 'rgba(255,255,255,0.1)',
  kacaGambarGaris: 'rgba(255,255,255,0.25)',

  // Penanda desain ([VERIFIKASI]) dan label status.
  verifyBorder: '#B57400',
  verifyInk: '#8A5800',
  verifyBg: '#FFF8E6',
  statusBg: '#FFF3D0',
  statusInk: '#6B4A00',

  // Chip status fitur (F8, ChipStatus): dua status saja, Uji terbatas dan Segera.
  // Dibedakan lewat kecerahan, ikon, dan teks (bukan warna saja).
  statusGaris: '#F0C95C', // tepi chip Segera (amber)
  chipUjiGelap: 'rgba(255,255,255,0.12)', // isi chip Uji terbatas di blok gelap
  chipUjiGelapGaris: 'rgba(255,255,255,0.75)', // tepi chip Uji terbatas di blok gelap
};

// Gaya chip status fitur. Kunci = nilai status di lib/fitur.js (STATUS_CHIP),
// ditambah varian blok gelap untuk Uji terbatas. Kontras teks terhadap isi:
// putih di #2F327D ~11:1, #6B4A00 di #FFF3D0 ~7:1, putih di isi transparan di
// atas gradasi gelap > 7:1.
export const chipStatus = {
  tinggi: 26,
  'uji-terbatas': { bg: colors.brandDark, ink: colors.white, garis: colors.brandDark },
  segera: { bg: colors.statusBg, ink: colors.statusInk, garis: colors.statusGaris },
  'uji-terbatas-gelap': { bg: colors.chipUjiGelap, ink: colors.white, garis: colors.chipUjiGelapGaris },
};

export const gradients = {
  brand: 'linear-gradient(135deg,#5E5CE6 0%,#2F327D 100%)',
  brandHover: 'linear-gradient(135deg,#4B49CF 0%,#2A2C6E 100%)',
  dark: 'linear-gradient(135deg,#2F327D 0%,#2A2C6E 100%)',
  tint: 'linear-gradient(135deg,rgba(94,92,230,0.10) 0%,#F5F5FC 45%,rgba(47,50,125,0.08) 100%)',
  hero: 'linear-gradient(180deg,rgba(94,92,230,0.06) 0%,rgba(94,92,230,0) 100%)',
  heroFade: 'linear-gradient(180deg,rgba(255,255,255,0) 0%,#FFFFFF 100%)',
  stepLine: 'linear-gradient(90deg,#5E5CE6,#D9DCF5)',
  stepLineVertikal: 'linear-gradient(180deg,#5E5CE6,#D9DCF5)', // garis linimasa
};

// Blob latar (lingkaran buram). Setiap butir: posisi, ukuran, warna, blur.
export const blobs = {
  gelap: [
    { left: -160, top: -160, size: 460, color: 'rgba(94,92,230,0.55)', blur: 130 },
    { right: -140, bottom: -140, size: 420, color: 'rgba(56,161,255,0.35)', blur: 140 },
  ],
  hero: [
    { left: -120, top: -80, size: 420, color: 'rgba(94,92,230,0.35)', blur: 130 },
    { right: -100, top: 40, size: 380, color: 'rgba(56,161,255,0.28)', blur: 140 },
  ],
  cta: [
    { right: -80, top: -80, size: 280, color: 'rgba(255,255,255,0.14)', blur: 6 },
    { left: -60, bottom: -100, size: 260, color: 'rgba(56,161,255,0.35)', blur: 60 },
  ],
  // Halaman dalam (F2): kilau pada kartu gradasi besar.
  banner: [{ right: -90, top: -90, size: 300, color: 'rgba(255,255,255,0.12)', blur: 6 }], // banner analitik
  panelJenis: [{ right: -90, top: -90, size: 280, color: 'rgba(255,255,255,0.12)', blur: 6 }], // kartu jenis sekolah
  stripGelap: [{ left: -60, bottom: -120, size: 320, color: 'rgba(94,92,230,0.55)', blur: 100 }], // strip Prakersa
  // Halaman Perusahaan (F6): lingkaran kilau di pojok kartu pendiri (tanpa blur).
  kartuPendiri: [{ right: -60, top: -60, size: 220, color: 'rgba(255,255,255,0.14)', blur: 0 }],
  // Halaman konversi (F3): hero Jadwalkan Demo (blob kanan di dasar, bukan di atas).
  heroBawah: [
    { left: -120, top: -80, size: 420, color: 'rgba(94,92,230,0.35)', blur: 130 },
    { right: -100, bottom: -60, size: 380, color: 'rgba(56,161,255,0.28)', blur: 140 },
  ],
  // Halaman Blog (F7): kilau di pojok kiri atas kartu artikel utama.
  artikelUtama: [{ left: -120, top: -120, size: 360, color: 'rgba(94,92,230,0.55)', blur: 100 }],
};

export const radius = {
  tag: '6px',
  menuItem: '8px',
  navItem: '10px',
  tabItem: '10px', // item bar tab bawah
  tombol: '12px',
  tombolAtas: '12px',
  kartuKecil: '16px',
  kartuFakta: '18px', // kartu fakta hero Afiliator (F6)
  ikon: '16px',
  barTab: '16px', // kotak Demo terangkat di bar tab bawah dan bar tab gradasi
  panelMenu: '14px',
  kartu: '20px',
  kartuSedang: '24px',
  kartuBesar: '28px',
  kartuXL: '32px',
  kartuPromo: '36px', // kartu promo (halaman Promo)
  // Radius khusus peraga (mock/) dan kartu langkah Beranda.
  ikonKecil: '8px', // kotak ikon centang kecil (langkah pertama Pendampingan)
  batang: '8px 8px 4px 4px', // batang grafik peraga dasbor
  kartuStat: '14px', // kotak angka dan bar tersambung peraga dasbor
  kartuLangkah: '18px', // kartu langkah Pendampingan dan kartu melayang peraga dasbor
  balon: '18px 18px 18px 6px', // balon notifikasi peraga ponsel
  layarPonsel: '34px',
  ponsel: '44px',
  lembar: '24px 24px 0 0', // lembar bawah seluler (hanya sudut atas)
  cta: '40px',
  // Halaman Blog dan Kalkulator (F7).
  kutipan: '0 20px 20px 0', // kutipan bergaris kiri di isi artikel
  opsi: '18px', // opsi jawaban kalkulator
  nomorKecil: '10px', // kotak nomor baris pengantar kalkulator
  lingkaran: '50%', // avatar penulis, cincin skor, dan penanda radio
};

export const shadows = {
  kartu: '0 1px 2px rgba(16,24,40,0.04)',
  tombol: '0 12px 24px -12px rgba(94,92,230,0.6)',
  menu: '0 18px 40px -18px rgba(47,46,133,0.32)',
  mockup: '0 30px 60px -30px rgba(47,46,133,0.38)',
  barTab: '0 -8px 24px -16px rgba(16,24,40,0.18)',
  demoTab: '0 12px 24px -12px rgba(94,92,230,0.7)',
  tabGradasi: '0 14px 30px -16px rgba(94,92,230,0.7)',
  keAtas: '0 14px 28px -12px rgba(47,50,125,0.65)',
  kartuAksen: '0 30px 60px -30px rgba(94,92,230,0.7)', // kartu gradasi di latar gelap/terang (Beranda)
  lembar: '0 -20px 40px -20px rgba(23,22,58,0.4)',
  tabKartu: '0 18px 36px -18px rgba(94,92,230,0.7)', // kartu tab jenis sekolah (aktif)
  formulir: '0 30px 60px -30px rgba(47,50,125,0.35)', // kartu formulir (F3)
  dokumenUtama: '0 24px 50px -30px rgba(47,50,125,0.35)', // kartu dokumen utama (Legalitas, F5)
};

// Nilai khusus peraga (mock/ dan hiasan di Beranda). Bukan bagian sistem desain
// umum: dikumpulkan di sini supaya komponen peraga tidak menulis warna, gradasi,
// atau bayangan sendiri.
const KUNING_ATAS = '#FFBF3F'; // ujung atas batang sorot

export const peraga = {
  suksesBg: '#ECFDF3', // latar label status "tersambung"
  suksesInk: '#067647', // teks label status dan tren naik
  hariAkhir: '#B54708', // teks hari yang disorot di grafik
  kuningAtas: KUNING_ATAS,
  blobUngu: 'rgba(94,92,230,0.55)',
  blobBiru: 'rgba(56,161,255,0.35)',
  gradasi: {
    batang: `linear-gradient(180deg,${colors.brand},${colors.brandDark})`,
    batangSorot: `linear-gradient(180deg,${KUNING_ATAS},${colors.yellow})`,
    garisLangkahPertama: `linear-gradient(90deg,${colors.yellow},${colors.brand})`, // kuning ke merek
  },
  bayangan: {
    dasbor: '0 24px 56px -20px rgba(47,46,133,0.35)',
    kartuScan: '0 18px 40px -16px rgba(47,46,133,0.4)',
    kartuKabar: '0 22px 48px -18px rgba(47,46,133,0.45)',
    ponsel: '0 36px 70px -30px rgba(16,16,51,0.7)',
    balon: '0 1px 2px rgba(16,24,40,0.06)',
    perhatian: '0 24px 50px -24px rgba(16,16,51,0.6)', // peraga "Perlu perhatian" (Fitur)
  },
};

// Peraga tampilan produk LAD (mock/lad dan halaman Analitik, F4). Nilai dari
// desain LAD.dc.html. Semua isi peraga adalah data contoh (DUMMY), bukan data
// nyata. Warna selalu berdampingan dengan angka atau label teks.
export const peragaLad = {
  perhatianBg: '#FFF1D6', // kartu Perlu perhatian, sel dan tanda penanda P1 sampai P4
  perhatianGaris: '#F7D28A',
  perhatianInk: '#7A4B00',
  pengayaanBg: '#D9FBF4', // kartu Pengayaan, sel tinggi, tanda penanda P5
  pengayaanGaris: '#8BE8D6',
  pengayaanInk: '#0B6B5D',
  belumCukupBg: '#F6F7FB', // kartu Data belum cukup (garis putus), kolom isian saran
  belumCukupGaris: '#98A2B3',
  lengkapBg: '#E8F0FF', // kartu Kelengkapan nilai TP
  garisKartu: 'rgba(16,24,40,0.06)',
  catatanBg: '#F8F9FC', // kartu Data belum cukup (halaman) dan catatan bukan diagnosis
  inkSedang: '#344054', // judul kecil "Muncul bila", isi kolom saran
  batasAbu: '#D0D5DD', // tepi tombol Abaikan saran
  segmenBelum: '#F5A524', // belum tuntas (bergaris miring agar tidak hanya warna)
  segmenTuntas: '#4F93FF',
  segmenPengayaan: '#19D3B0',
  garisMiring: 'rgba(255,255,255,0.6)',
  kktp: '#FF7A59', // garis KKTP pada grafik tren
  kktpInk: '#C4452A', // teks "KKTP 75" pada grafik tren
  wajib: '#D92D20', // tanda bintang kolom wajib
  bayangan: {
    ringkasan: '0 40px 70px -30px rgba(47,50,125,0.45)', // kartu ringkasan hero
    saranMini: '0 24px 50px -24px rgba(47,50,125,0.5)', // kartu "Saran tindak lanjut" melayang
    kartuProfil: '0 30px 60px -34px rgba(47,50,125,0.4)', // kartu profil murid dan saran
  },
};

export const layout = {
  lebarKonten: 1200,
  padX: { xs: '20px', md: '40px' },
  tinggiHeader: { xs: 64, md: 76 },
  tinggiPromo: 44,
  // 84 px termasuk area aman perangkat (env(safe-area-inset-bottom)).
  tinggiBarTab: 'max(84px, calc(64px + env(safe-area-inset-bottom, 0px)))',
  targetSentuh: 44,
  zHeader: 10,
  zKeAtas: 1100,
  zScrim: 1190,
  zLembar: 1195,
  zBarTab: 1200,
};

// Skala huruf: [web, seluler]. xs = seluler, sm = tablet kecil (langkah antara
// dari CSS desain pada lebar 980), md ke atas = web.
export const huruf = {
  judulUtama: {
    fontSize: { xs: '28px', sm: '38px', md: '52px' },
    lineHeight: { xs: 1.25, md: 1.18 },
    letterSpacing: '-0.02em',
    fontWeight: 600,
  },
  judulBagian: {
    fontSize: { xs: '22px', sm: '30px', md: '36px' },
    lineHeight: { xs: 1.3, md: 1.25 },
    letterSpacing: '-0.01em',
    fontWeight: 600,
  },
  subjudul: {
    fontSize: { xs: '15px', md: '17px' },
    lineHeight: { xs: 1.6, md: 1.75 },
    fontWeight: 400,
  },
  judulKartu: {
    fontSize: { xs: '17px', md: '20px' },
    lineHeight: 1.3,
    fontWeight: 600,
  },
  isi: {
    fontSize: '14px',
    lineHeight: 1.7,
    fontWeight: 400,
  },
  angkaBesar: {
    fontSize: { xs: '22px', md: '34px' },
    lineHeight: 1.1,
    fontWeight: 700,
  },
  // Halaman dalam (F2).
  angkaKartu: { fontSize: { xs: '20px', md: '30px' }, lineHeight: 1.15, fontWeight: 700 }, // kartu angka hero Fitur
  angkaKartuTeks: { fontSize: { xs: '18px', md: '22px' }, lineHeight: 1.15, fontWeight: 700 }, // angka berupa teks ("Web + HP")
  judulBanner: { fontSize: { xs: '22px', md: '32px' } }, // h2 banner analitik (menimpa judulBagian)
  judulPanel: { fontSize: { xs: '20px', md: '30px' } }, // h2 strip Prakersa dan nama jenis sekolah
  judulKartuBesar: { fontSize: { xs: '18px', md: '24px' }, lineHeight: 1.3, fontWeight: 600 }, // kartu perbandingan
  judulModul: { fontSize: { xs: '16px', md: '18px' }, lineHeight: 1.3, fontWeight: 600 }, // kartu modul sebaris
  judulTab: { fontSize: { xs: '16px', md: '18px' }, fontWeight: 600 }, // kartu tab jenis sekolah
  // Halaman konversi (F3).
  judulFormulirHero: { fontSize: { xs: '26px', sm: '36px', md: '46px' } }, // h1 Jadwalkan Demo (menimpa judulUtama)
  judulFormulir: { fontSize: { xs: '18px', md: '22px' }, lineHeight: 1.3, fontWeight: 600 }, // judul kartu formulir
  judulTerkirim: { fontSize: { xs: '20px', md: '26px' }, lineHeight: 1.3, fontWeight: 600 }, // judul panel terkirim
  judulPromo: { fontSize: { xs: '22px', md: '34px' }, lineHeight: 1.25, fontWeight: 600 }, // judul kartu promo
  // Halaman Bukti (F5).
  judulSorot: { fontSize: { xs: '20px', md: '26px' }, lineHeight: 1.25, fontWeight: 600 }, // banner sorot (Keamanan)
  judulSorotBesar: { fontSize: { xs: '20px', md: '28px' }, lineHeight: 1.25, fontWeight: 600 }, // banner sorot (Testimoni)
  judulKartuKaca: { fontSize: { xs: '17px', md: '19px' }, lineHeight: 1.3, fontWeight: 600 }, // kartu kebijakan (Legalitas)
  judulDokumenUtama: { fontSize: { xs: '18px', md: '24px' }, lineHeight: 1.3, fontWeight: 600 }, // kartu dokumen utama
  labelDokumenUtama: { fontSize: '12px', fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', lineHeight: 1.4 },
  angkaRingkasan: { fontSize: { xs: '26px', md: '40px' }, lineHeight: 1.1, fontWeight: 700 }, // kartu angka kaca (Dampak)
  angkaMitra: { fontSize: { xs: '22px', md: '32px' }, lineHeight: 1.1, fontWeight: 700 }, // kartu angka terang (Sekolah Mitra)
  angkaStudi: { fontSize: { xs: '18px', md: '24px' }, lineHeight: 1.3, fontWeight: 700 }, // nilai metrik studi kasus
  isiTestimoni: { fontSize: '15px', lineHeight: 1.75, fontWeight: 400 }, // kutipan testimoni
  bintang: { fontSize: { xs: '16px', md: '18px' } }, // ukuran deret bintang peringkat
  // Halaman Perusahaan (F6).
  inisialPendiri: { fontSize: { xs: '28px', md: '64px' }, fontWeight: 700, lineHeight: 'normal' }, // inisial di kartu pendiri
  tandaKutip: { fontSize: { xs: '28px', md: '72px' }, lineHeight: 0.8, fontWeight: 700 }, // tanda kutip besar
  kutipanPendiri: { fontSize: { xs: '17px', md: '20px' }, lineHeight: 1.7, fontWeight: 400 }, // kutipan pendiri
  tahunLinimasa: { fontSize: '13px', fontWeight: 700, lineHeight: 'normal' }, // tahun pada kartu linimasa
  judulLinimasa: { fontSize: { xs: '16px', md: '18px' }, lineHeight: 'normal', fontWeight: 600 }, // judul kartu linimasa
  judulHubungi: { fontSize: { xs: '18px', md: '24px' }, lineHeight: 'normal', fontWeight: 600 }, // judul blok hubungi
  judulKeuntungan: { fontSize: { xs: '17px', md: '19px' }, lineHeight: 1.3, fontWeight: 600 }, // kartu keuntungan afiliator
  // Halaman Blog (F7).
  judulUtamaBlog: { fontSize: { xs: '22px', md: '32px' }, lineHeight: 1.3, fontWeight: 600 }, // kartu artikel utama
  judulDaftarBlog: { fontSize: { xs: '18px', md: '22px' }, lineHeight: 1.3, fontWeight: 600 }, // "Artikel terbaru"
  judulKartuArtikel: { fontSize: { xs: '16px', md: '17px' }, lineHeight: 1.4, fontWeight: 600 }, // judul kartu artikel
  judulHeroArtikel: { fontSize: { xs: '26px', sm: '34px', md: '42px' } }, // h1 artikel (menimpa judulUtama)
  judulIsiArtikel: { fontSize: { xs: '20px', md: '26px' }, lineHeight: 1.3, fontWeight: 600 }, // h2 di isi artikel
  isiArtikel: { fontSize: { xs: '16px', md: '17px' }, lineHeight: { xs: 1.6, md: 1.75 }, fontWeight: 400 }, // paragraf artikel
  kutipanArtikel: { fontSize: { xs: '17px', md: '19px' }, lineHeight: 1.7, fontWeight: 400 }, // kutipan di isi artikel
  judulBilah: { fontSize: '16px', lineHeight: 1.4, fontWeight: 600 }, // judul kartu putih bilah samping
  judulAjakanBilah: { fontSize: { xs: '17px', md: '20px' }, lineHeight: 1.4, fontWeight: 600 }, // kartu gradasi bilah samping
  // Halaman Fitur Lengkap per peran (F8).
  judulSub: { fontSize: { xs: '20px', md: '26px' }, lineHeight: 1.3, fontWeight: 600 }, // subjudul tab (Waka kurikulum, Guru BK)
  judulGrupBesar: { fontSize: { xs: '18px', md: '20px' }, lineHeight: 1.3, fontWeight: 600 }, // nama grup di kartu grup besar
  judulButirGrup: { fontSize: '16px', lineHeight: 1.4, fontWeight: 600 }, // judul fitur di kartu grup besar
  judulKartuRingkas: { fontSize: '16px', lineHeight: 1.35, fontWeight: 600 }, // judul kartu ringkas
  labelGrup: {
    fontSize: { xs: '12.5px', md: '13px' },
    fontWeight: 600,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    lineHeight: 1.4,
  }, // label grup kartu (Presensi, Kesiswaan, ...)
  // Halaman Kalkulator (F7).
  judulSoal: { fontSize: { xs: '18px', md: '22px' }, lineHeight: 1.4, fontWeight: 600 }, // pertanyaan
  angkaSkor: { fontSize: { xs: '22px', md: '36px' }, lineHeight: 1, fontWeight: 700 }, // angka di cincin skor
  judulTingkat: { fontSize: { xs: '18px', md: '24px' }, lineHeight: 1.3, fontWeight: 600 }, // nama tingkat hasil
  eyebrow: {
    fontSize: '12.5px',
    fontWeight: 600,
    letterSpacing: '0.14em',
    textTransform: 'uppercase',
    lineHeight: 1.4,
  },
};

export const gerak = {
  cepat: '150ms',
  sedang: '200ms',
  lembar: '260ms',
  ease: 'cubic-bezier(0.22, 1, 0.36, 1)',
};

// Bendera tampilan. Penanda desain ([VERIFIKASI]) tersembunyi secara bawaan
// dan tidak boleh menyala di produksi.
export const flags = {
  tampilkanPenandaDesain: false,
  // Pratinjau di DEV: tombol ke halaman yang belum dibangun tampil aktif dan
  // menuju HalamanSegera. Di produksi tombol mengikuti `tersedia` di data/nav.js.
  pratinjauTombolAktif: import.meta.env.DEV,
  // Formulir (Jadwalkan Demo dan Akun Guru Mandiri): satu-satunya penentu apakah
  // formulir boleh mengirim. Aktif bila VITE_LANDING_FORM_URL berisi endpoint
  // VALID (https; lihat lib/endpoint.js), atau di DEV (mode simulasi, lihat
  // lib/kirimFormulir.js).
  // Di produksi tanpa endpoint: formulir tidak dirender sama sekali; kartunya
  // diganti ajakan WhatsApp resmi dan teks sekitarnya ikut menyebut WhatsApp
  // (lib/teksKeadaan.js). Rilis tanpa formulir diputuskan pemilik 28 Nov 2026;
  // formulir (bersama pilihan jam demo) menyusul Januari 2027.
  formulirAktif:
    endpointValid(import.meta.env.VITE_LANDING_FORM_URL, { dev: import.meta.env.DEV }) !== null || import.meta.env.DEV,
  // Gerbang rilis halaman Analitik Pembelajaran (LAD) tidak ada di sini: sumber
  // tunggalnya lib/gerbang.js (LAD_DIRILIS), dibaca routes.jsx dan data/nav.js
  // langsung supaya tokens.js tidak masuk chunk entry.
};
