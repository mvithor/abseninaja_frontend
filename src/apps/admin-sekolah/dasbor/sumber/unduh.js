// Unduh laporan kehadiran gerbang: periode, parameter, dan nama berkas. Tanpa React.

export const JALUR_UNDUH = '/api/v1/admin-sekolah/download/laporan-kehadiran-gerbang';

/**
 * Kemampuan backend yang terpasang. Keduanya sedang ditulis; ubah menjadi `true` setelah server menerima `kelas_id` dan
 * `format=pdf|xlsx`. Selama `false`, pilihannya tampil nonaktif dan parameternya tidak dikirim.
 */
export const DUKUNGAN_UNDUH = Object.freeze({ kelas: false, xlsx: false });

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

/** Parameter permintaan dan nama berkasnya. Yang belum didukung server tidak pernah ikut. */
export function permintaanUnduh({ mulai, akhir, kelasId = null, format }, dukungan = DUKUNGAN_UNDUH) {
  const jenis = dukungan.xlsx && format === 'xlsx' ? 'xlsx' : 'pdf';
  return {
    params: {
      tanggal_mulai: mulai,
      tanggal_akhir: akhir,
      ...(dukungan.kelas && kelasId !== null && { kelas_id: kelasId }),
      ...(dukungan.xlsx && { format: jenis }),
    },
    jenisBerkas: jenis === 'xlsx' ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'application/pdf',
    namaBerkas: `Laporan_Kehadiran_Gerbang_${mulai}_${akhir}.${jenis}`,
  };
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
  if (galat?.response?.status === 429) return 'Terlalu sering. Tunggu beberapa saat, lalu coba lagi.';
  return badan?.msg || 'Gagal mengunduh laporan.';
}
