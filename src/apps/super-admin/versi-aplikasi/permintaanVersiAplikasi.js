// Permintaan versi aplikasi mobile ke backend (rute khusus super admin) dan pembacaan galatnya.
import {
  PESAN_LAYANAN_BELUM_TERSEDIA,
  adalahEndpointBelumAda,
  klasifikasiHasilTidakPasti,
  teksServerAman,
} from '../../../utils/hasilTidakPasti.js';
import {
  BIDANG_ISIAN,
  adalahBelumDiatur,
  adalahJawabanVersi,
  adalahVersiPlatform,
} from './aturanVersiAplikasi.js';

export const JALUR_VERSI = '/api/v1/super-admin/versi-aplikasi';

/** Kunci kueri memuat id akun agar data tidak pernah dibaca sesi lain. */
export const kunciKueriVersi = (userId) => ['versi-aplikasi', userId];

export const PESAN_SIMPAN_BERHASIL = 'Versi aplikasi berhasil disimpan.';
export const PESAN_MUAT_GAGAL = 'Data versi aplikasi belum dapat dimuat. Periksa koneksi lalu coba lagi.';
export const PESAN_BENTUK_ASING = 'Jawaban server atas data versi aplikasi tidak dikenali. Coba muat lagi.';
export const PESAN_BUKAN_SUPER_ADMIN = 'Hanya akun super admin yang dapat mengelola versi aplikasi.';
export const PESAN_SIMPAN_GAGAL = 'Versi aplikasi belum dapat disimpan. Periksa isian lalu coba lagi.';
export const PESAN_HASIL_TIDAK_PASTI = (
  'Koneksi terputus atau server tidak menjawab dengan pasti. '
  + 'Hasil penyimpanan versi aplikasi belum dapat dipastikan; muat ulang data terlebih dahulu.'
);

const pesanServer = (data) => teksServerAman(data?.msg) ?? teksServerAman(data?.message);
const galatMuat = (pesan) => Object.assign(new Error(pesan), { pesanPengguna: pesan });

/** Hanya mengembalikan data yang bentuknya utuh; selain itu melempar galat berpesan (`pesanPengguna`). */
export async function ambilVersiAplikasi(klien) {
  let respons;
  try {
    respons = await klien.get(JALUR_VERSI);
  } catch (err) {
    if (adalahEndpointBelumAda(err)) throw galatMuat(PESAN_LAYANAN_BELUM_TERSEDIA);
    // Teks 403 dari server memuat sapaan; dipakai teks sendiri.
    if (err?.response?.status === 403) throw galatMuat(PESAN_BUKAN_SUPER_ADMIN);
    throw galatMuat(pesanServer(err?.response?.data) ?? PESAN_MUAT_GAGAL);
  }
  const data = respons?.data?.data;
  if (!adalahJawabanVersi(data)) throw galatMuat(PESAN_BENTUK_ASING);
  return data;
}

/**
 * Menyimpan satu platform. PUT mengganti utuh, jadi disertakan `diubah_pada` milik `dasar` (nilai tersimpan yang
 * menjadi pijakan isian saat pengguna menekan simpan); server menolak simpan bila nilainya sudah berganti.
 */
export async function kirimVersiPlatform(klien, { platform, badan, dasar }) {
  // Penanda diteruskan persis seperti yang diterima dari server (null bila belum diatur), tanpa diformat ulang.
  const respons = await klien.put(
    `${JALUR_VERSI}/${platform}`, { ...badan, diubah_pada_diharapkan: dasar.diubah_pada },
  );
  const data = respons?.data?.data;
  // 200 tanpa data platform ini (mis. halaman portal jaringan) tidak membuktikan apa pun: hasil belum pasti.
  if (!adalahVersiPlatform(data, platform) || adalahBelumDiatur(data)) {
    throw new Error('Jawaban server atas perubahan versi aplikasi tidak dikenali.');
  }
  return { data, pesan: pesanServer(respons.data) ?? PESAN_SIMPAN_BERHASIL };
}

/** 409: penanda `diubah_pada` yang dikirim sudah usang, sehingga server tidak menyimpan apa pun. */
const KODE_SUDAH_BERUBAH = 'VERSI_SUDAH_BERUBAH';
/** Penolakan server yang berarti nilai tersimpan di halaman perlu dimuat ulang. */
const KODE_MINTA_MUAT_ULANG = Object.freeze(['URUTAN_VERSI_MINIMUM', KODE_SUDAH_BERUBAH]);

/** Server menyebut nama bidang di awal pesan validasi. */
function bidangDariGalat(kode, pesan) {
  if (kode === 'URUTAN_VERSI_MINIMUM') return 'kode_build_minimum';
  if (kode !== 'DATA_TIDAK_VALID') return null;
  return BIDANG_ISIAN.find((bidang) => pesan.startsWith(`${bidang} `)) ?? null;
}

export function bacaGalatSimpan(galat) {
  const { hasilTidakPasti, status, data, kode } = klasifikasiHasilTidakPasti(galat);
  const hasil = (pesan, bidang = {}) => ({
    hasilTidakPasti,
    kode,
    pesan,
    bidang,
    muatUlang: KODE_MINTA_MUAT_ULANG.includes(kode),
    // Selama true, simpan berikutnya pasti ditolak lagi sebelum data terbaru diterima.
    usang: kode === KODE_SUDAH_BERUBAH,
  });
  if (hasilTidakPasti) return hasil(PESAN_HASIL_TIDAK_PASTI);
  if (adalahEndpointBelumAda(galat)) return hasil(PESAN_LAYANAN_BELUM_TERSEDIA);
  if (status === 403) return hasil(PESAN_BUKAN_SUPER_ADMIN);
  const pesan = pesanServer(data) ?? PESAN_SIMPAN_GAGAL;
  const bidang = bidangDariGalat(kode, pesan);
  return hasil(pesan, bidang ? { [bidang]: pesan } : {});
}
