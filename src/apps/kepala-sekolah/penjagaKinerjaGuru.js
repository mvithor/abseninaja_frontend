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
// Sesi lintas tab dan kedaluwarsa pasif TIDAK lagi ditangani di sini: keduanya berlaku untuk semua portal dan ada di
// `utils/penjagaSesi.js`. Berkas ini hanya menjaga cache Kinerja Guru selama sesi yang sama berjalan.
//
// Jaring pengaman UTAMA ada di `useBersihkanKinerjaSaatLepas.js`: begitu halaman Kinerja Guru dilepas (tombol kembali, pengalihan
// /forbidden, pindah portal, tautan langsung), keluarga kunci milik id aktif dibuang. Penjaga di berkas ini adalah lapis kedua
// dan menutup yang terjadi SELAGI halaman terbuka (403, persona berubah, sesi kedaluwarsa pasif, sesi berubah di tab lain).
// Semua pembersihan terpilih dibatasi pada id pemilik konteks yang terdampak (kunci posisi kedua); pergantian sesi tetap
// dikosongkan seluruhnya oleh `pasangPembersihCacheSesi`.
//
// Gagal tertutup peringkat (kontrak 40.6): 503 AUDIT_GAGAL mengosongkan hasil peringkat yang terdampak (kueri yang gagal
// dan semua halaman peringkat lain yang masih tersimpan). Data baru hanya dari sukses berikutnya yang lolos audit.

import { getUserPortals } from '../../portals/registry.js';
import { adalahKunciKinerja, adalahKunciPeringkat, naikkanGenerasiKonteks } from './apiKinerjaGuru.js';

export const PORTAL_KEPALA = 'kepala-sekolah';
/** Kunci kueri konteks akun yang disegarkan `useKonteks`: ['konteks', idPengguna, jalur]. */
export const KUNCI_KONTEKS = Object.freeze(['konteks']);
/** Akun masuk dan registri portal mengenalinya sebagai kepala sekolah aktif. */
export const adalahKepalaAktif = (user) => (
  Boolean(user?.accessToken) && getUserPortals(user).some((p) => p.key === PORTAL_KEPALA)
);

/** Kunci milik id pengguna tertentu; tanpa id (undefined) berlaku untuk semua id. */
const milikId = (kunci, userId) => userId === undefined || kunci[1] === userId;

/** Mengosongkan data sebuah kueri tanpa menghapusnya dan tanpa memicu muat ulang (status galat dipertahankan). */
function kosongkanData(query) {
  if (query.state.data !== undefined) query.setState({ data: undefined, dataUpdatedAt: 0 });
}

/**
 * Kueri yang masih diamati hanya dikosongkan datanya, yang tidak diamati dibuang. Membuang kueri yang masih tampil membuat
 * pengamatnya membangun dan memintanya lagi pada render berikutnya; dua endpoint yang gagal lalu saling membuang tanpa henti.
 */
function buangAtauKosongkan(queryClient, saring, kecuali) {
  queryClient.removeQueries({ predicate: (q) => saring(q) && q !== kecuali && q.getObserversCount() === 0 });
  queryClient.getQueryCache().findAll({ predicate: saring }).forEach(kosongkanData);
  if (kecuali) kosongkanData(kecuali);
}

/**
 * Membatalkan permintaan yang masih terbang dan membuang keluarga Kinerja Guru milik `userId` (tanpa `userId`: semua id).
 * `kecuali` (sebuah Query) hanya dikosongkan datanya. `pertahankanDiamati` dipakai penjaga galat: layarnya masih terpasang.
 * Tanpa itu (halaman dilepas, keluar, ganti persona) semuanya dibuang.
 */
export function bersihkanKinerjaGuru(queryClient, { userId, kecuali = null, pertahankanDiamati = false } = {}) {
  naikkanGenerasiKonteks();
  const milik = (q) => adalahKunciKinerja(q.queryKey) && milikId(q.queryKey, userId);
  const saring = { predicate: (q) => milik(q) && q !== kecuali };
  queryClient.cancelQueries(saring);
  if (pertahankanDiamati) {
    buangAtauKosongkan(queryClient, milik, kecuali);
    return;
  }
  queryClient.removeQueries(saring);
  if (kecuali) kosongkanData(kecuali);
}

/** Gagal tertutup: hasil peringkat milik `userId` yang terdampak dikosongkan; yang tidak sedang tampil dibuang. */
export function kosongkanHasilPeringkat(queryClient, { userId, kecuali = null } = {}) {
  buangAtauKosongkan(queryClient, (q) => adalahKunciPeringkat(q.queryKey) && milikId(q.queryKey, userId), kecuali);
}

/**
 * Memasang penjaga pada penyimpan Redux dan cache kueri.
 *
 * @param {object} p
 * @param {object} p.store penyimpan Redux (`getState`, `subscribe`)
 * @param {object} p.queryClient
 * @returns fungsi untuk melepas semua langganan.
 */
export function pasangPenjagaKinerjaGuru({ store, queryClient }) {
  let kepalaSebelumnya = adalahKepalaAktif(store.getState().user);
  const lepasStore = store.subscribe(() => {
    const user = store.getState().user;
    const kini = adalahKepalaAktif(user);
    if (kini === kepalaSebelumnya) return;
    kepalaSebelumnya = kini;
    bersihkanKinerjaGuru(queryClient, { userId: user?.userId ?? undefined });
  });

  const lepasCache = queryClient.getQueryCache().subscribe((peristiwa) => {
    if (peristiwa.type !== 'updated' || peristiwa.action?.type !== 'error') return;
    const { query } = peristiwa;
    if (!adalahKunciKinerja(query.queryKey)) return;
    const pemilik = query.queryKey[1];
    const jenis = query.state.error?.info?.jenis;
    if (jenis === 'akses_ditolak') {
      bersihkanKinerjaGuru(queryClient, { userId: pemilik, kecuali: query, pertahankanDiamati: true });
      // Hanya konteks pemilik kueri ini yang disegarkan.
      queryClient.invalidateQueries({ queryKey: [...KUNCI_KONTEKS, pemilik] });
    } else if (jenis === 'audit_gagal') {
      kosongkanHasilPeringkat(queryClient, { userId: pemilik, kecuali: query });
    }
  });

  return () => {
    lepasStore();
    lepasCache();
  };
}
