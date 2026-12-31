// Sesi mengajar hari ini di dasbor: turunan dari daftar halaman Sesi Mengajar (GET monitoring/sesi, satu sesi = satu
// blok). Status diputuskan server; di sini hanya urutan kartu, hitungan baris, dan bentuk hasil kueri.
import { lewatMenit } from '../../sesi/aturan.js';
import { pesanGalatSesi } from '../../sesi/pesan.js';
import { jamTampil, menitDariJam } from '../aturan/waktu.js';
import { BELUM_TERSEDIA } from './muat.js';

export const BARIS_SESI = 8;

// Yang perlu perhatian di atas. Guru nonaktif dan berhalangan tidak bisa mengisi, jadi paling akhir.
const PERINGKAT = Object.freeze({
  belum_diisi: 0, berlangsung: 1, belum_mulai: 2, sudah_diisi: 3, guru_nonaktif: 4, guru_berhalangan: 4,
});
const peringkat = (s) => PERINGKAT[s.status] ?? 4;

/** Semua sesi dengan `kunci` dan `lewatMenit` (menurut jam server), terurut menurut perhatian, jam, lalu kelas. */
export function susunSesi(daftar, meta) {
  return daftar
    .map((s) => ({ ...s, kunci: `s:${s.sesiId}`, lewatMenit: s.status === 'belum_diisi' ? lewatMenit(s, meta) : null }))
    .sort((a, b) => (
      peringkat(a) - peringkat(b)
      || (menitDariJam(a.jamMulai) ?? 0) - (menitDariJam(b.jamMulai) ?? 0)
      || a.kelas.nama.localeCompare(b.kelas.nama, 'id', { numeric: true })
    ));
}

/** Masuk antrean "Sesi belum diisi" dan barisnya bisa diklik. */
export const perluDiingatkan = (sesi) => sesi.status === 'belum_diisi' && sesi.wajibIsi;

/** Delapan baris kartu: "Sudah diisi" dan guru yang tidak bisa mengisi hanya mengisi sisa tempat. */
export const pilihSesi = (terurut, jumlah = BARIS_SESI) => terurut.slice(0, jumlah);

export function catatanSesi(ditampilkan, total) {
  if (ditampilkan >= total) return `Menampilkan ${total} sesi.`;
  return `Menampilkan ${ditampilkan} dari ${total} sesi. Yang belum diisi dan sedang berlangsung ada di atas.`;
}

export const rentangJam = (sesi) => (
  sesi.jamSelesai ? `${jamTampil(sesi.jamMulai)} sampai ${jamTampil(sesi.jamSelesai)}` : jamTampil(sesi.jamMulai)
);

/**
 * Hasil `useDaftarSesi` dalam bentuk yang dibaca blok dasbor: `data.tanggal` untuk menolak jawaban hari lain, dan rute
 * yang belum terpasang (404) sebagai "belum tersedia", bukan galat. Akses yang dicabut (403) membuang data lama.
 */
export function bentukKueriSesi({ data, error, refetch }) {
  const galat = error ? pesanGalatSesi(error) : null;
  if (galat?.belumTersedia) return { data: BELUM_TERSEDIA, error: null, refetch };
  const isi = galat?.status === 403 ? undefined : data;
  return { data: isi && { ...isi, tanggal: isi.meta?.tanggal }, error, refetch };
}

/** Daftarnya ada dan memang untuk hari ini menurut sekolah. */
export const sesiSegar = (data, hariIni) => Boolean(data?.daftar) && data.tanggal === hariIni;
