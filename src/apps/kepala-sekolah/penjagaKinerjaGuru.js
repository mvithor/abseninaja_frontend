// Penjaga cache Kinerja Guru (DK-B). Nama guru dan peringkat hanya boleh tampil selama akses kepala sekolah sah dan,
// untuk peringkat, selama audit akses lolos. `pasangPembersihCacheSesi` (utils/cacheSesi.js) sudah mengosongkan cache saat
// keluar atau ganti akun; penjaga ini menutup tiga celah yang tidak lewat jalur itu:
//
//  1. Akses ditolak (403): seluruh keluarga Kinerja Guru dibatalkan dan dibuang (kecuali kueri yang menerima 403, yang
//     datanya dikosongkan), permintaan yang masih terbang dibuang jawabannya, dan konteks akun disegarkan dari server
//     (`['konteks']`) supaya penjaga rute memakai daftar persona mutakhir.
//  2. Persona kepala sekolah berubah pada id dan token yang sama (`setDaftarPersona`): keluarga dibuang, jadi hasil lama
//     tidak muncul lagi ketika persona diberikan kembali; hasil baru hanya dari respons server dalam konteks baru.
//  3. Pengguna pindah dari portal kepala (pemilih portal di profil): `bersihkanKinerjaGuru` dipanggil dari sana.
//
// Gagal tertutup peringkat (kontrak 40.6): 503 AUDIT_GAGAL mengosongkan hasil peringkat yang terdampak (kueri yang gagal
// dan semua halaman peringkat lain yang masih tersimpan). Data baru hanya dari sukses berikutnya yang lolos audit.

import { getUserPortals } from '../../portals/registry.js';
import { adalahKunciKinerja, adalahKunciPeringkat, naikkanGenerasiKonteks } from './apiKinerjaGuru.js';

export const PORTAL_KEPALA = 'kepala-sekolah';
/** Kunci kueri konteks akun yang disegarkan `useKonteks`. */
export const KUNCI_KONTEKS = Object.freeze(['konteks']);

/** Akun masuk dan registri portal mengenalinya sebagai kepala sekolah aktif. */
export const adalahKepalaAktif = (user) => (
  Boolean(user?.accessToken) && getUserPortals(user).some((p) => p.key === PORTAL_KEPALA)
);

/** Mengosongkan data sebuah kueri tanpa menghapusnya dan tanpa memicu muat ulang (status galat dipertahankan). */
function kosongkanData(query) {
  if (query.state.data !== undefined) query.setState({ data: undefined, dataUpdatedAt: 0 });
}

/**
 * Membatalkan permintaan yang masih terbang dan membuang seluruh keluarga Kinerja Guru. `kecuali` (sebuah Query) hanya
 * dikosongkan datanya, bukan dihapus, supaya pengamat aktifnya tidak mengulang permintaan yang sama tanpa henti.
 */
export function bersihkanKinerjaGuru(queryClient, { kecuali = null } = {}) {
  naikkanGenerasiKonteks();
  const saring = { predicate: (q) => adalahKunciKinerja(q.queryKey) && q !== kecuali };
  queryClient.cancelQueries(saring);
  queryClient.removeQueries(saring);
  if (kecuali) kosongkanData(kecuali);
}

/** Gagal tertutup: hasil peringkat yang terdampak dikosongkan; halaman peringkat lain yang tersimpan dibuang. */
export function kosongkanHasilPeringkat(queryClient, { kecuali = null } = {}) {
  queryClient.removeQueries({ predicate: (q) => adalahKunciPeringkat(q.queryKey) && q !== kecuali });
  if (kecuali) kosongkanData(kecuali);
}

/**
 * Memasang penjaga pada penyimpan Redux dan cache kueri.
 * @returns fungsi untuk melepas semua langganan.
 */
export function pasangPenjagaKinerjaGuru({ store, queryClient }) {
  let kepalaSebelumnya = adalahKepalaAktif(store.getState().user);
  const lepasStore = store.subscribe(() => {
    const kini = adalahKepalaAktif(store.getState().user);
    if (kini === kepalaSebelumnya) return;
    kepalaSebelumnya = kini;
    bersihkanKinerjaGuru(queryClient);
  });

  const lepasCache = queryClient.getQueryCache().subscribe((peristiwa) => {
    if (peristiwa.type !== 'updated' || peristiwa.action?.type !== 'error') return;
    const { query } = peristiwa;
    if (!adalahKunciKinerja(query.queryKey)) return;
    const jenis = query.state.error?.info?.jenis;
    if (jenis === 'akses_ditolak') {
      bersihkanKinerjaGuru(queryClient, { kecuali: query });
      queryClient.invalidateQueries({ queryKey: KUNCI_KONTEKS });
    } else if (jenis === 'audit_gagal') {
      kosongkanHasilPeringkat(queryClient, { kecuali: query });
    }
  });

  return () => { lepasStore(); lepasCache(); };
}
