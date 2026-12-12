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
// Jaring pengaman UTAMA ada di `useBersihkanKinerjaSaatLepas.js`: begitu halaman Kinerja Guru dilepas (tombol kembali, pengalihan
// /forbidden, pindah portal, tautan langsung), keluarga kunci milik id aktif dibuang. Penjaga di berkas ini adalah lapis kedua
// dan menutup yang terjadi SELAGI halaman terbuka (403, persona berubah, sesi kedaluwarsa pasif, sesi berubah di tab lain).
// Semua pembersihan terpilih dibatasi pada id pemilik konteks yang terdampak (kunci posisi kedua); pergantian sesi tetap
// dikosongkan seluruhnya oleh `pasangPembersihCacheSesi`.
//
// Gagal tertutup peringkat (kontrak 40.6): 503 AUDIT_GAGAL mengosongkan hasil peringkat yang terdampak (kueri yang gagal
// dan semua halaman peringkat lain yang masih tersimpan). Data baru hanya dari sukses berikutnya yang lolos audit.

import { getUserPortals } from '../../portals/registry.js';
import isTokenExpired from '../../utils/isTokenExpired.js';
import { adalahKunciKinerja, adalahKunciPeringkat, naikkanGenerasiKonteks } from './apiKinerjaGuru.js';

export const PORTAL_KEPALA = 'kepala-sekolah';
/** Kunci kueri konteks akun yang disegarkan `useKonteks`: ['konteks', idPengguna, jalur]. */
export const KUNCI_KONTEKS = Object.freeze(['konteks']);
/** Kunci penyimpanan sesi bawaan aplikasi untuk store (src/store/Store.js: key 'root'). Hanya DIBACA dari peristiwa tab lain. */
export const KUNCI_PERSIST = 'persist:root';
/** Jeda pemeriksaan kedaluwarsa pasif (ms). Memakai `isTokenExpired` yang sudah ada, tanpa dekoder JWT baru. */
export const JEDA_PERIKSA_KEDALUWARSA_MS = 30_000;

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
 * Membatalkan permintaan yang masih terbang dan membuang keluarga Kinerja Guru milik `userId` (tanpa `userId`: semua id).
 * `kecuali` (sebuah Query) hanya dikosongkan datanya, bukan dihapus, supaya pengamat aktifnya tidak mengulang permintaan
 * yang sama tanpa henti.
 */
export function bersihkanKinerjaGuru(queryClient, { userId, kecuali = null } = {}) {
  naikkanGenerasiKonteks();
  const saring = { predicate: (q) => adalahKunciKinerja(q.queryKey) && milikId(q.queryKey, userId) && q !== kecuali };
  queryClient.cancelQueries(saring);
  queryClient.removeQueries(saring);
  if (kecuali) kosongkanData(kecuali);
}

/** Gagal tertutup: hasil peringkat milik `userId` yang terdampak dikosongkan; halaman peringkat lain yang tersimpan dibuang. */
export function kosongkanHasilPeringkat(queryClient, { userId, kecuali = null } = {}) {
  queryClient.removeQueries({ predicate: (q) => adalahKunciPeringkat(q.queryKey) && milikId(q.queryKey, userId) && q !== kecuali });
  if (kecuali) kosongkanData(kecuali);
}

/**
 * Isi `persist:root` menjadi `{ userId, accessToken }`. Penyimpan sesi aplikasi menulis tiap irisan sebagai teks JSON di dalam JSON.
 * Nilai kosong (kunci dihapus) atau tak terbaca menghasilkan null, yang dianggap sesi sudah berakhir.
 */
export function bacaSesiDariPenyimpanan(nilai) {
  if (typeof nilai !== 'string') return null;
  try {
    const akar = JSON.parse(nilai);
    const user = typeof akar?.user === 'string' ? JSON.parse(akar.user) : akar?.user;
    if (!user || typeof user !== 'object') return null;
    return { userId: user.userId ?? null, accessToken: user.accessToken ?? null };
  } catch {
    return null;
  }
}

/**
 * Memasang penjaga pada penyimpan Redux dan cache kueri.
 *
 * @param {object} p
 * @param {object} p.store penyimpan Redux (`getState`, `subscribe`)
 * @param {object} p.queryClient
 * @param {() => void} [p.saatSesiBerakhir] dipanggil bila sesi tab ini harus diakhiri (token kedaluwarsa, akun berganti
 *   atau keluar di tab lain); aplikasi memakainya untuk `clearUser`, yang memicu pembersih sesi dan pengalihan ke login.
 * @param {{ addEventListener: Function, removeEventListener: Function }} [p.targetPenyimpanan] biasanya `window`, untuk
 *   peristiwa `storage` dari tab lain.
 * @param {number} [p.jedaPeriksaMs] jeda pemeriksaan kedaluwarsa pasif; 0 mematikannya.
 * @returns fungsi untuk melepas semua langganan.
 */
export function pasangPenjagaKinerjaGuru({
  store, queryClient, saatSesiBerakhir, targetPenyimpanan, jedaPeriksaMs = JEDA_PERIKSA_KEDALUWARSA_MS,
}) {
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
      bersihkanKinerjaGuru(queryClient, { userId: pemilik, kecuali: query });
      // Hanya konteks pemilik kueri ini yang disegarkan.
      queryClient.invalidateQueries({ queryKey: [...KUNCI_KONTEKS, pemilik] });
    } else if (jenis === 'audit_gagal') {
      kosongkanHasilPeringkat(queryClient, { userId: pemilik, kecuali: query });
    }
  });

  // Kedaluwarsa pasif: halaman dibiarkan terbuka sampai token lewat `exp`. Hasil dibuang dari tampilan dan sesi diakhiri
  // lewat jalur yang sudah ada, tanpa menunggu permintaan berikutnya.
  const periksaKedaluwarsa = () => {
    const user = store.getState().user;
    // Hanya sesi kepala sekolah: perilaku kedaluwarsa portal lain tidak diubah.
    if (!adalahKepalaAktif(user) || !isTokenExpired(user.accessToken)) return;
    bersihkanKinerjaGuru(queryClient, { userId: user.userId ?? undefined });
    saatSesiBerakhir?.();
  };
  const pewaktu = jedaPeriksaMs > 0 ? setInterval(periksaKedaluwarsa, jedaPeriksaMs) : null;
  pewaktu?.unref?.();

  // Sesi berubah di tab lain (login akun lain, keluar, atau token baru): nilai `persist:root` berubah.
  const saatPenyimpananBerubah = (peristiwa) => {
    if (peristiwa?.key !== null && peristiwa?.key !== KUNCI_PERSIST) return;
    const kini = store.getState().user;
    if (!adalahKepalaAktif(kini)) return;
    const baru = bacaSesiDariPenyimpanan(peristiwa.newValue);
    if (baru && baru.userId === kini.userId && baru.accessToken === kini.accessToken) return;
    bersihkanKinerjaGuru(queryClient, { userId: kini.userId ?? undefined });
    // Keluar, atau akun lain: sesi tab ini tidak lagi sama dengan sesi tersimpan. Token baru pada akun yang sama hanya
    // membuang hasil tersimpan (diambil ulang dengan token tab ini).
    if (!baru || !baru.accessToken || baru.userId !== kini.userId) saatSesiBerakhir?.();
  };
  targetPenyimpanan?.addEventListener?.('storage', saatPenyimpananBerubah);

  return () => {
    lepasStore();
    lepasCache();
    if (pewaktu) clearInterval(pewaktu);
    targetPenyimpanan?.removeEventListener?.('storage', saatPenyimpananBerubah);
  };
}
