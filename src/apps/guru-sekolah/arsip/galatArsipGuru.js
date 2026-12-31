// Galat memuat daftar Arsip guru menjadi keadaan layar. Satu fungsi untuk tiga sumber (rekap, ekskul, perangkat
// ajar). 403 berarti akses Arsip dicabut (bukan "tanpa penugasan": guru tanpa penugasan tetap punya Arsip), jadi
// bukan keadaan kosong. 429 dan 503 membawa jeda dari Retry-After.
import { teksServerAman } from '../../../utils/hasilTidakPasti.js';
import { detikDariRetryAfter } from '../../kepala-sekolah/tenggat.js';

const bacaHeader = (headers, nama) => headers?.[nama] ?? headers?.get?.(nama) ?? null;

/**
 * @returns {{ jenis: 'ditolak'|'sesi'|'batas_laju'|'sibuk'|'belum_ada'|'tahun'|'jaringan'|'umum', pesan: string,
 *   bisaCobaLagi: boolean, detik?: number }}
 */
export function uraiGalatArsip(error) {
  const status = error?.response?.status;
  const data = error?.response?.data;
  const dariServer = teksServerAman(data?.message) || teksServerAman(data?.msg);
  if (status === 403) return { jenis: 'ditolak', bisaCobaLagi: false, pesan: dariServer || 'Akses ke Arsip ditolak.' };
  if (status === 401) return { jenis: 'sesi', bisaCobaLagi: false, pesan: 'Sesi berakhir. Masuk kembali untuk melanjutkan.' };
  if (status === 429 || status === 503) {
    const detik = detikDariRetryAfter(bacaHeader(error.response.headers, 'retry-after'));
    return status === 429
      ? { jenis: 'batas_laju', bisaCobaLagi: true, detik, pesan: `Terlalu banyak permintaan. Coba lagi dalam ${detik} detik.` }
      : { jenis: 'sibuk', bisaCobaLagi: true, detik, pesan: `Layanan sedang sibuk. Coba lagi dalam ${detik} detik.` };
  }
  if (status === 404) {
    // 404 tanpa `kode` = rute belum terpasang (server lama); 404 tahun ajaran selalu berkode.
    return data?.kode
      ? { jenis: 'tahun', bisaCobaLagi: true, pesan: 'Tahun ajaran itu tidak tersedia di Arsip.' }
      : { jenis: 'belum_ada', bisaCobaLagi: false, pesan: 'Fitur ini belum tersedia di server yang sedang dipakai.' };
  }
  if (!error?.response) {
    return { jenis: 'jaringan', bisaCobaLagi: true, pesan: 'Sambungan terputus. Periksa jaringan, lalu coba lagi.' };
  }
  return { jenis: 'umum', bisaCobaLagi: true, pesan: dariServer || 'Arsip gagal dimuat. Coba lagi beberapa saat lagi.' };
}
