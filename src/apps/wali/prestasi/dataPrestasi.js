// Label dan pembentukan data prestasi. Server menyimpan kode ("JUARA_2", "KABUPATEN", "REGU"); yang tampil kata wajar.
// Nilai yang sudah berupa kata dibiarkan apa adanya.
import { ada } from '../../../components/wali-mobile/mobileConfig.js';
import { alamatBerkasDemo } from '../../../utils/alamatDemo.js';

const KATA = {
  JUARA_1: 'Juara 1', JUARA_2: 'Juara 2', JUARA_3: 'Juara 3',
  HARAPAN_1: 'Harapan 1', HARAPAN_2: 'Harapan 2', HARAPAN_3: 'Harapan 3',
  AKADEMIK: 'Akademik', NON_AKADEMIK: 'Non-akademik',
  INDIVIDU: 'Individu', REGU: 'Kelompok', KELOMPOK: 'Kelompok',
};

export const label = (kode) => {
  if (!ada(kode)) return '';
  const s = String(kode).trim();
  if (KATA[s]) return KATA[s];
  // Kode lain (FINALIS, KABUPATEN, TEKNOLOGI, ...) ditulis seperti kata biasa.
  if (!/^[A-Z0-9_]+$/.test(s)) return s;
  return s.toLowerCase().split('_').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
};

export const isJuara = (peringkat) => /^juara/i.test(label(peringkat));

const URUTAN_TINGKAT = { sekolah: 1, kecamatan: 2, kabupaten: 3, kota: 3, provinsi: 4, nasional: 5, internasional: 6 };

/** Tingkat paling tinggi dalam daftar, atau '' bila kosong / tak dikenal. */
export const tingkatTertinggi = (daftar = []) =>
  daftar.reduce((tinggi, p) => {
    const t = label(p.tingkat);
    return (URUTAN_TINGKAT[t.toLowerCase()] || 0) > (URUTAN_TINGKAT[tinggi.toLowerCase()] || 0) ? t : tinggi;
  }, '');

/**
 * Nama anak sendiri yang pasti terlibat. Daftar hanya membawa 3 anggota pertama (`anggota_preview`), jadi hasilnya bisa
 * kurang dari sebenarnya pada lomba beregu besar, tetapi tidak pernah salah anak.
 */
export const anakTerlibat = (prestasi, daftarAnak = []) => {
  const anggota = prestasi?.anggota || prestasi?.anggota_preview || [];
  return daftarAnak.filter((a) => anggota.some((m) => m.siswa_id === a.siswa_id)).map((a) => a.nama_siswa);
};

/**
 * Pencarian server mencocokkan kode ("JUARA_1"), sedangkan yang diketik "Juara 1". `_` pada ILIKE cocok dengan satu karakter
 * apa pun, jadi "Juara_1" menemukan kode maupun judul "Juara 1 ...".
 */
export const kataCari = (q) => String(q || '').trim().replace(/^(juara|harapan)\s+([123])$/i, '$1_$2');

/** Hanya tautan web yang dibuka. */
export const tautanAman = (url) => (alamatBerkasDemo(url) || /^https?:\/\//i.test(String(url || '').trim()) ? String(url).trim() : '');

export const adalahGambar = (url) => /\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(String(url || ''));
