import { lazy } from 'react';
import Loadable from 'src/layouts/full/shared/loadable/Loadable';
import { REGISTRI_RUTE } from './data/nav';
import { ALAT_DIRILIS, BUKTI_DIRILIS, LAD_DIRILIS, PERUSAHAAN_DIRILIS, PROMO_DIRILIS } from './lib/gerbang';

// Rute landing (di bawah LandingLayout, sudah didaftarkan di src/routes/Router.jsx).
// Halaman produksi ditambahkan di `anak` per fase; tiap halaman menjadi chunk
// lazy sendiri. Landing.jsx lama tetap ada di disk sebagai cadangan rollback,
// tetapi tidak lagi terdaftar. Rute di REGISTRI_RUTE (data/nav.js) dengan
// `tersedia: true` wajib punya halaman di sini.
//
// Gerbang rilis LAD (lib/gerbang.js): rute /analitik-pembelajaran hanya
// didaftarkan bila LAD_DIRILIS menyala (DEV, atau build dengan
// VITE_LANDING_LAD_AKTIF=true). Bila mati, rute tidak ada (404 di produksi) dan
// chunk halaman Analitik tidak ikut build. Nilainya sama dengan
// REGISTRI_RUTE.analitik.tersedia, jadi menu mengikuti rute.
//
// Hanya saat import.meta.env.DEV (chunk-nya tidak ikut build produksi):
//  - /landing-dev/fondasi : halaman uji visual komponen fondasi
//  - HalamanSegera untuk setiap rute di REGISTRI_RUTE yang `tersedia: false`,
//    supaya tombol pratinjau (flags.pratinjauTombolAktif) punya tujuan.
function buatRute() {
  const Beranda = Loadable(lazy(() => import('./pages/Beranda')));
  const Fitur = Loadable(lazy(() => import('./pages/Fitur')));
  const UntukSekolah = Loadable(lazy(() => import('./pages/UntukSekolah')));
  const Pendampingan = Loadable(lazy(() => import('./pages/Pendampingan')));
  const Paket = Loadable(lazy(() => import('./pages/Paket')));
  const JadwalkanDemo = Loadable(lazy(() => import('./pages/JadwalkanDemo')));
  const GuruMandiri = Loadable(lazy(() => import('./pages/GuruMandiri')));
  // Path ditulis langsung (bukan dari REGISTRI_RUTE) supaya data/nav.js tetap
  // di luar chunk entry. Harus sama dengan REGISTRI_RUTE di data/nav.js.
  const anak = [
    { path: '/', element: <Beranda /> },
    { path: '/produk/fitur', element: <Fitur /> },
    { path: '/produk/untuk-sekolah', element: <UntukSekolah /> },
    { path: '/produk/pendampingan', element: <Pendampingan /> },
    { path: '/produk/paket', element: <Paket /> },
    { path: '/jadwalkan-demo', element: <JadwalkanDemo /> },
    { path: '/akun-guru-mandiri', element: <GuruMandiri /> },
  ];

  // Gerbang rilis Promo (lib/gerbang.js): halaman /produk/promo berisi promo
  // CONTOH (diskon 20%, tanggal berakhir dummy), jadi hanya didaftarkan bila
  // PROMO_DIRILIS menyala (DEV, atau build dengan VITE_LANDING_PROMO_AKTIF=true).
  // Bila mati, rute tidak ada (404 di produksi) dan chunk halaman Promo tidak
  // ikut build. Nilainya sama dengan REGISTRI_RUTE.promo.tersedia.
  if (PROMO_DIRILIS) {
    const Promo = Loadable(lazy(() => import('./pages/Promo')));
    anak.push({ path: '/produk/promo', element: <Promo /> });
  }

  if (LAD_DIRILIS) {
    const Analitik = Loadable(lazy(() => import('./pages/Analitik')));
    anak.push({ path: '/analitik-pembelajaran', element: <Analitik /> });
  }

  // Gerbang rilis Bukti (lib/gerbang.js): lima halaman /bukti/* berisi klaim
  // DUMMY, jadi hanya didaftarkan bila BUKTI_DIRILIS menyala (DEV, atau build
  // dengan VITE_LANDING_BUKTI_AKTIF=true). Bila mati, kelima rute tidak ada (404
  // di produksi) dan chunk halamannya tidak ikut build. Nilainya sama dengan
  // REGISTRI_RUTE.dampak/testimoni/sekolahMitra/keamananData/legalitas.tersedia.
  if (BUKTI_DIRILIS) {
    const Dampak = Loadable(lazy(() => import('./pages/Dampak')));
    const Testimoni = Loadable(lazy(() => import('./pages/Testimoni')));
    const SekolahMitra = Loadable(lazy(() => import('./pages/SekolahMitra')));
    const KeamananData = Loadable(lazy(() => import('./pages/KeamananData')));
    const Legalitas = Loadable(lazy(() => import('./pages/Legalitas')));
    anak.push(
      { path: '/bukti/dampak', element: <Dampak /> },
      { path: '/bukti/testimoni', element: <Testimoni /> },
      { path: '/bukti/sekolah-mitra', element: <SekolahMitra /> },
      { path: '/bukti/keamanan-data', element: <KeamananData /> },
      { path: '/bukti/legalitas', element: <Legalitas /> },
    );
  }

  // Gerbang rilis Perusahaan (lib/gerbang.js): tiga halaman berisi data DUMMY dan
  // program afiliator belum ada, jadi hanya didaftarkan bila PERUSAHAAN_DIRILIS
  // menyala (DEV, atau build dengan VITE_LANDING_PERUSAHAAN_AKTIF=true). Bila mati,
  // ketiga rute tidak ada (404 di produksi) dan chunk halamannya tidak ikut build.
  // Nilainya sama dengan REGISTRI_RUTE.tentangKami/kerjaSama/afiliator.tersedia.
  if (PERUSAHAAN_DIRILIS) {
    const TentangKami = Loadable(lazy(() => import('./pages/TentangKami')));
    const KerjaSama = Loadable(lazy(() => import('./pages/KerjaSama')));
    const Afiliator = Loadable(lazy(() => import('./pages/Afiliator')));
    anak.push(
      { path: '/tentang-kami', element: <TentangKami /> },
      { path: '/kerja-sama', element: <KerjaSama /> },
      { path: '/afiliator', element: <Afiliator /> },
    );
  }

  // Gerbang rilis alat (lib/gerbang.js): Blog dan Kalkulator berisi konten CONTOH
  // (artikel dummy, pertanyaan dan rumus skor contoh), jadi hanya didaftarkan bila
  // ALAT_DIRILIS menyala (DEV, atau build dengan VITE_LANDING_ALAT_AKTIF=true).
  // Bila mati, ketiga rute tidak ada (404 di produksi) dan chunk halamannya tidak
  // ikut build. Nilainya sama dengan REGISTRI_RUTE.blog/kalkulator.tersedia.
  // /blog/:slug tidak ada di REGISTRI_RUTE (anak dari /blog), jadi penjaga DEV di
  // bawah tidak memeriksanya; ia dijaga oleh bendera yang sama dengan /blog.
  if (ALAT_DIRILIS) {
    const Blog = Loadable(lazy(() => import('./pages/Blog')));
    const BlogArtikel = Loadable(lazy(() => import('./pages/BlogArtikel')));
    const Kalkulator = Loadable(lazy(() => import('./pages/Kalkulator')));
    anak.push(
      { path: '/blog', element: <Blog /> },
      { path: '/blog/:slug', element: <BlogArtikel /> },
      { path: '/kalkulator', element: <Kalkulator /> },
    );
  }

  if (import.meta.env.DEV) {
    const DevFondasi = Loadable(lazy(() => import('./pages/DevFondasi')));
    anak.push({ path: '/landing-dev/fondasi', element: <DevFondasi /> });

    const HalamanSegera = Loadable(lazy(() => import('./pages/HalamanSegera')));
    // Penjaga sinkron (hanya DEV): rute `tersedia: true` di REGISTRI_RUTE harus
    // punya halaman di `anak`. Path di atas ditulis literal, jadi salah ketik
    // tidak terlihat sampai menu menaut ke 404. /login dan /privacy-policy
    // dilayani Router.jsx, bukan landing.
    const DILAYANI_ROUTER = ['/login', '/privacy-policy'];
    const terdaftar = new Set(anak.map((a) => a.path));
    Object.entries(REGISTRI_RUTE).forEach(([kunci, r]) => {
      if (r.tersedia && !DILAYANI_ROUTER.includes(r.to) && !terdaftar.has(r.to)) {
        console.error(`[landing] REGISTRI_RUTE.${kunci} ditandai tersedia tetapi ${r.to} belum terdaftar di routes.jsx`);
      }
    });
    Object.values(REGISTRI_RUTE)
      .filter((r) => !r.tersedia)
      .forEach((r) => anak.push({ path: r.to, element: <HalamanSegera /> }));
  }

  const LandingLayout = Loadable(lazy(() => import('./layout/LandingLayout')));
  return [{ element: <LandingLayout />, children: anak }];
}

export const landingRoutes = buatRute();
