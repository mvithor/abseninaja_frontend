// Unduh laporan kehadiran gerbang: periode, parameter, dan nama berkas. Tanpa React.
import { bersihkanNamaBerkas } from '../../../../utils/berkas.js';

export const JALUR_UNDUH = '/api/v1/admin-sekolah/download/laporan-kehadiran-gerbang';

/**
 * Kemampuan backend yang terpasang (`kelas_id` dan `format=pdf|xlsx`). Bila `false`, pilihannya tampil nonaktif dan
 * parameternya tidak dikirim. Server lama mengabaikan keduanya, jadi backend harus terbit lebih dulu.
 */
export const DUKUNGAN_UNDUH = Object.freeze({ kelas: true, xlsx: true });

export const PERIODE = Object.freeze([
  Object.freeze({ nilai: 'hari', label: 'Hari ini' }),
  Object.freeze({ nilai: 'tujuh', label: '7 hari belajar' }),
  Object.freeze({ nilai: 'bulan', label: 'Bulan ini' }),
  Object.freeze({ nilai: 'pilih', label: 'Pilih tanggal' }),
]);

/** `hariBelajar`: tanggal hari belajar terakhir (urut naik) dari peta dasbor; kosong berarti tidak diketahui. */
export function rentangUnduh({ periode, hariIni, hariBelajar = [], mulai = '', akhir = '' }) {
  if (periode === 'hari') return { mulai: hariIni, akhir: hariIni };
  if (periode === 'bulan') return { mulai: `${hariIni.slice(0, 8)}01`, akhir: hariIni };
  if (periode === 'tujuh') return hariBelajar.length ? { mulai: hariBelajar[0], akhir: hariBelajar.at(-1) } : null;
  return { mulai, akhir };
}

export function galatRentang(rentang) {
  if (!rentang) return 'Hari belajar belum diketahui. Pilih periode lain.';
  if (!rentang.mulai || !rentang.akhir) return 'Tanggal mulai dan tanggal akhir wajib diisi.';
  return rentang.mulai > rentang.akhir ? 'Tanggal mulai tidak boleh sesudah tanggal akhir.' : '';
}

export const formatBawaan = (dukungan = DUKUNGAN_UNDUH) => (dukungan.xlsx ? 'xlsx' : 'pdf');

const MIME = Object.freeze({
  pdf: 'application/pdf',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
});

/**
 * Parameter permintaan dan nama cadangan berkasnya (dipakai bila server tidak mengirim nama). Yang belum didukung server
 * tidak pernah ikut.
 */
export function permintaanUnduh({ mulai, akhir, kelasId = null, namaKelas = '', format }, dukungan = DUKUNGAN_UNDUH) {
  const jenis = dukungan.xlsx && format === 'xlsx' ? 'xlsx' : 'pdf';
  const saring = dukungan.kelas && kelasId !== null;
  // Nama kelas ikut nama berkas supaya dua unduhan beda kelas tidak bernama sama.
  const kelas = saring ? String(namaKelas).replace(/[^A-Za-z0-9-]+/g, '_').replace(/^_+|_+$/g, '') : '';
  return {
    params: {
      tanggal_mulai: mulai,
      tanggal_akhir: akhir,
      ...(saring && { kelas_id: kelasId }),
      ...(dukungan.xlsx && { format: jenis }),
    },
    format: jenis,
    namaBerkas: `Laporan_Kehadiran_Gerbang_${kelas ? `${kelas}_` : ''}${mulai}_${akhir}.${jenis}`,
  };
}

/** Nama lampiran dari `Content-Disposition` (dibuka CORS oleh server), sudah dibersihkan; '' bila tidak ada. */
export function namaDariHeader(headers) {
  const teks = String(headers?.['content-disposition'] ?? '');
  const berkode = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(teks)?.[1];
  let nama = /filename\s*=\s*"([^"]*)"/i.exec(teks)?.[1] ?? /filename\s*=\s*([^;]+)/i.exec(teks)?.[1] ?? '';
  if (berkode) {
    try {
      nama = decodeURIComponent(berkode.trim());
    } catch {
      // Sandi persen rusak: pakai bentuk `filename` biasa.
    }
  }
  return nama.trim() ? bersihkanNamaBerkas(nama.trim()) : '';
}

// Byte awal berkas sah: "%PDF-" dan tanda arsip zip (xlsx).
const TANDA = Object.freeze({ pdf: [0x25, 0x50, 0x44, 0x46, 0x2d], xlsx: [0x50, 0x4b, 0x03, 0x04] });
const TIPE_TAK_JELAS = Object.freeze(['', 'application/octet-stream']);

async function diawali(blob, tanda) {
  if (typeof blob?.slice !== 'function') return false;
  const awal = new Uint8Array(await blob.slice(0, tanda.length).arrayBuffer());
  return awal.length === tanda.length && tanda.every((byte, i) => awal[i] === byte);
}

/**
 * Nama dan jenis berkas, atau null bila jawaban bukan berkas berformat yang dipilih (halaman pemeliharaan, JSON, atau
 * server lama yang menjawab PDF untuk xlsx): jangan disimpan sebagai berkas. Tipe yang tidak menyatakan apa-apa (kosong
 * atau octet-stream dari perantara) diterima hanya bila byte awalnya cocok.
 */
export async function hasilUnduh(headers, permintaan, blob) {
  const tipe = String(headers?.['content-type'] || blob?.type || '').split(';')[0].trim().toLowerCase();
  const jenisBerkas = MIME[permintaan.format];
  const sah = TIPE_TAK_JELAS.includes(tipe) ? await diawali(blob, TANDA[permintaan.format]) : tipe === jenisBerkas;
  return sah ? { namaBerkas: namaDariHeader(headers) || permintaan.namaBerkas, jenisBerkas } : null;
}

/** Jawaban galat berupa blob berisi JSON; dibaca pesannya. */
export async function pesanGalatUnduh(galat) {
  let badan = galat?.response?.data;
  if (typeof Blob === 'function' && badan instanceof Blob) {
    try {
      badan = JSON.parse(await badan.text());
    } catch {
      badan = null;
    }
  }
  if (badan?.kode === 'TIDAK_DITEMUKAN') return 'Kelas itu tidak ditemukan di sekolah ini. Pilih kelas lain.';
  // PDF_MASIH_DISIAPKAN membawa kalimat servernya sendiri; batas laju lain memakai kalimat umum.
  if (galat?.response?.status === 429 && badan?.kode !== 'PDF_MASIH_DISIAPKAN') return 'Terlalu sering. Tunggu beberapa saat, lalu coba lagi.';
  return badan?.msg || 'Gagal mengunduh laporan.';
}
