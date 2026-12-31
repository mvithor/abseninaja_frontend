/**
 * Satu aturan "hasil belum pasti" untuk mutasi layar admin sekolah (status murid, aktifkan murid,
 * tambah dan ubah wali, tambah murid, status admin) beserta kunci kirim ulang yang hidup di luar
 * objek galat.
 *
 * Aturan (`klasifikasiHasilTidakPasti`):
 * - Tanpa respons (putus jaringan, batas waktu, permintaan dibatalkan di tengah jalan, peramban luring):
 *   belum pasti, karena permintaan dapat saja sudah diterima dan disimpan server.
 * - SEMUA 5xx, apa pun badannya (HTML gerbang, JSON `{ msg: 'Internal Server Error' }`, kosong):
 *   belum pasti. Di backend (komit d756b29) 500 juga dikirim bila galat terjadi sesudah commit atau
 *   saat commit (koneksi putus), dan 502/504 berasal dari gerbang yang tidak tahu nasib permintaan.
 * - Kecuali kode 5xx yang secara kode PASTI tidak menulis apa pun (`KODE_5XX_PASTI_TANPA_TULIS`).
 *   Saat ini hanya 503 `WHATSAPP_NONAKTIF`: di `wali-siswa-controller.js` (resendAccountInfo,
 *   resendActivationLink), `wa-session-controller.js`, dan `wa-send-notification-controller.js`
 *   jawaban itu dikirim pada baris pertama handler, sebelum transaksi atau kueri apa pun
 *   (`utils/saklar-whatsapp.js`).
 *   Dan 503 `KALENDER_SIBUK` (operasional.MD bagian 37.1): API tulis agenda dan libur nasional menunggu kunci
 *   advisori kalender paling lama lima detik SEBELUM menulis; bila habis, server menjawab 503 tanpa menulis apa pun.
 *   Pengguna boleh langsung mencoba lagi, jadi layar tidak dikunci.
 * - Galat lokal yang ditandai `tanpaKirim: true` (permintaan tidak pernah dikirim) bukan belum pasti.
 *
 * Mutasi memakai `OPSI_MUTASI_TANPA_JEDA` (`networkMode: 'always'`, tanpa ulang otomatis): saat
 * luring mutasi tidak pernah dijeda TanStack lalu terkirim sendiri ketika daring, tetapi langsung
 * gagal tanpa respons sehingga masuk aturan di atas.
 *
 * Kunci kirim ulang (`penyimpanKunciHasilTidakPasti`) disimpan per sasaran (mis. `murid:<uuid>`),
 * bukan di objek galat: menutup peringatan atau menutup lalu membuka ulang dialog untuk sasaran
 * yang sama tidak membukanya. Kunci hanya dilepas oleh `muatUlangLaluBukaKunci`, yaitu sesudah
 * `muatUlangKueriAktif` benar-benar berhasil, atau oleh jawaban server yang pasti untuk sasaran itu.
 *
 * Kunci milik sesi masuk: `bersihkan()` (keluar, keluar paksa, masuk) mengosongkannya dan mengganti nomor sesi.
 * Mutasi mencatat nomor sesi saat dikirim (`onMutate` pada `OPSI_MUTASI_TANPA_JEDA`), sehingga jawaban yang baru
 * tiba sesudah pergantian akun diabaikan dan nama dari akun sebelumnya tidak tersimpan lagi.
 *
 * Catatan keamanan: isi kunci hanya pesan tetap dan `konteks` kecil (mis. nama yang dikirim, untuk kueri
 * pemeriksa); tidak pernah memuat alasan, catatan, sandi, email, atau tautan. Isinya hanya hidup di memori.
 * Satu pengecualian: penanda pencairan kantin oleh sekolah menyimpan isian percobaannya, termasuk nomor bukti dan catatan,
 * karena kirim ulang dengan kunci lama wajib membawa isian yang persis sama.
 */

import { useCallback, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { muatUlangKueriAktif, pesanGalatMuatUlang } from '../components/berkas/muatUlangDaftar.js';
import { ambilGenerasiSesi, daftarkanPendengarGenerasi, naikkanGenerasiSesi } from './cacheSesi.js';

export const OPSI_MUTASI_TANPA_JEDA = Object.freeze({
  networkMode: 'always',
  retry: false,
  /** Nomor sesi saat permintaan dikirim; diteruskan pemanggil ke `catatHasilMutasiPadaKunci`. */
  onMutate: () => ({ sesiKunci: penyimpanKunciHasilTidakPasti.sesi() }),
});

/** Kode 5xx yang pasti dijawab sebelum ada penulisan apa pun (lihat komentar berkas). */
export const KODE_5XX_PASTI_TANPA_TULIS = Object.freeze({
  WHATSAPP_NONAKTIF: 503,
  // operasional.MD bagian 37.1: kunci kalender tidak didapat dalam lima detik, penulisan belum dimulai.
  KALENDER_SIBUK: 503,
});

export const PESAN_LAYANAN_BELUM_TERSEDIA = 'Fitur ini belum tersedia di server yang sedang dipakai.';

const POLA_TEKS_TIDAK_AMAN = /internal server error|bad gateway|gateway time-?out|service unavailable|endpoint not found|<\s*(?:!doctype|html|body|head)/i;

const adalahObjekBiasa = (nilai) => (
  nilai !== null
  && typeof nilai === 'object'
  && !Array.isArray(nilai)
  && !(nilai instanceof Error)
);

const teksTerisi = (nilai) => (typeof nilai === 'string' && nilai.trim() !== '' ? nilai.trim() : null);

/**
 * Teks dari server yang aman ditampilkan; `null` untuk teks kosong, teks bawaan berbahasa Inggris
 * ("Internal Server Error", "Bad Gateway", "Endpoint not found"), atau potongan HTML.
 */
export function teksServerAman(nilai) {
  const teks = teksTerisi(nilai);
  if (!teks) return null;
  if (POLA_TEKS_TIDAK_AMAN.test(teks)) return null;
  return teks;
}

/** Membuat galat lokal untuk permintaan yang tidak pernah dikirim (bukan hasil belum pasti). */
export function buatGalatTanpaKirim(pesan) {
  return Object.assign(new Error(pesan), { tanpaKirim: true });
}

/**
 * Mengklasifikasikan galat mutasi.
 * @returns {{ hasilTidakPasti: boolean, status: number|null, data: object|null, kode: string|null }}
 */
export function klasifikasiHasilTidakPasti(galat) {
  if (galat === null || typeof galat !== 'object') {
    return { hasilTidakPasti: false, status: null, data: null, kode: null };
  }
  if (galat.tanpaKirim === true) {
    return { hasilTidakPasti: false, status: null, data: null, kode: null };
  }
  const respons = galat.response;
  if (!respons || typeof respons !== 'object') {
    return { hasilTidakPasti: true, status: null, data: null, kode: null };
  }
  const status = typeof respons.status === 'number' ? respons.status : null;
  const data = adalahObjekBiasa(respons.data) ? respons.data : null;
  const kode = teksTerisi(data?.kode);
  if (status === null) {
    return { hasilTidakPasti: true, status, data, kode };
  }
  if (status >= 500) {
    const pasti = Boolean(kode)
      && Object.hasOwn(KODE_5XX_PASTI_TANPA_TULIS, kode)
      && KODE_5XX_PASTI_TANPA_TULIS[kode] === status;
    return { hasilTidakPasti: !pasti, status, data, kode };
  }
  return { hasilTidakPasti: false, status, data, kode };
}

/** Pintasan boolean untuk `klasifikasiHasilTidakPasti`. */
export function adalahHasilTidakPasti(galat) {
  return klasifikasiHasilTidakPasti(galat).hasilTidakPasti;
}

/**
 * Endpoint belum ada di backend lama (`origin/main`): penangan 404 umum `{ error: 'Endpoint not found' }`,
 * atau 404 tanpa `kode` dan tanpa pesan. 404 berkode (mis. `SISWA_TIDAK_ADA`) BUKAN tanda ini.
 */
export function adalahEndpointBelumAda(galat) {
  const respons = galat?.response;
  if (!respons || respons.status !== 404) return false;
  const data = adalahObjekBiasa(respons.data) ? respons.data : null;
  if (teksTerisi(data?.kode)) return false;
  if (data && data.error === 'Endpoint not found') return true;
  return !teksTerisi(data?.msg) && !teksTerisi(data?.message);
}

// ---------------------------------------------------------------------------------------------
// Kunci kirim ulang per sasaran
// ---------------------------------------------------------------------------------------------

/**
 * Penyimpan kunci murni (tanpa React). Setiap entri tidak dapat diubah; perubahan membuat objek baru
 * supaya `useSyncExternalStore` membaca potret yang stabil.
 */
export function buatPenyimpanKunci(sumberGenerasi = null) {
  const peta = new Map();
  // Catatan yang tetap terbaca sesudah muat ulang membuka kunci, sampai ditutup atau ada kiriman baru (R-M1).
  const petaCatatan = new Map();
  const pendengar = new Set();
  let nomorSesi = 0;
  const beritahu = () => { pendengar.forEach((fn) => fn()); };
  const kosongkan = () => {
    peta.clear();
    petaCatatan.clear();
    beritahu();
  };

  return {
    sesi() {
      return sumberGenerasi ? sumberGenerasi.ambil() : nomorSesi;
    },
    ambil(kunci) {
      return (typeof kunci === 'string' && peta.get(kunci)) || null;
    },
    pasang(kunci, { pesan = '', konteks = null } = {}) {
      if (typeof kunci !== 'string' || kunci === '') return;
      petaCatatan.delete(kunci);
      peta.set(kunci, Object.freeze({
        pesan, konteks: konteks ? Object.freeze({ ...konteks }) : null, sedangMuatUlang: false, galatMuatUlang: '',
      }));
      beritahu();
    },
    ubah(kunci, perubahan) {
      const lama = peta.get(kunci);
      if (!lama) return;
      peta.set(kunci, Object.freeze({ ...lama, ...perubahan }));
      beritahu();
    },
    lepas(kunci) {
      if (peta.delete(kunci)) beritahu();
    },
    ambilCatatan(kunci) {
      return (typeof kunci === 'string' && petaCatatan.get(kunci)) || null;
    },
    pasangCatatan(kunci, isi = {}) {
      if (typeof kunci !== 'string' || kunci === '') return;
      petaCatatan.set(kunci, Object.freeze({ ...isi }));
      beritahu();
    },
    hapusCatatan(kunci) {
      if (petaCatatan.delete(kunci)) beritahu();
    },
    bersihkan() {
      // Pendengar selalu diberi tahu: pergantian sesi sendiri adalah perubahan (jeda ulang unggahan menunggunya).
      // Dengan sumber generasi bersama, nomor naik di sana dan pendengar generasi memanggil `kosongkanIsi`.
      if (sumberGenerasi) {
        sumberGenerasi.naikkan();
        return;
      }
      nomorSesi += 1;
      kosongkan();
    },
    /** Mengosongkan isi tanpa menaikkan nomor (nomor dikelola sumber generasi bersama). */
    kosongkanIsi: kosongkan,
    langgan(fn) {
      pendengar.add(fn);
      return () => { pendengar.delete(fn); };
    },
  };
}

// Nomor sesi penyimpan ini SAMA dengan generasi sesi bersama (`cacheSesi.js`): setiap jalur penghentian sesi (logout, keluar
// paksa, kedaluwarsa pasif, penghentian karena tab lain, ganti akun) menaikkannya, dan isinya ikut dikosongkan.
export const penyimpanKunciHasilTidakPasti = buatPenyimpanKunci({ ambil: ambilGenerasiSesi, naikkan: naikkanGenerasiSesi });
daftarkanPendengarGenerasi(() => penyimpanKunciHasilTidakPasti.kosongkanIsi());

/** Kirim (pertama atau ulang) hanya boleh bila sasaran tidak terkunci dan tidak sedang diproses. */
export function bolehKirimSasaran({ entriKunci = null, memproses = false } = {}) {
  return !memproses && !entriKunci;
}

/**
 * Memuat ulang kueri aktif lewat `muatUlangKueriAktif` dan HANYA melepas kunci bila berhasil.
 * Galat muat ulang dicatat pada entri dengan teks tetap (`pesanGalatMuatUlang`).
 * Saat kunci dilepas, catatan berisi `konteks` (dan hasil `buatCatatan(entri)`) dipasang supaya hasil pemeriksaan
 * dan langkah pemulihan masih dapat dibaca.
 */
export async function muatUlangLaluBukaKunci({
  penyimpan = penyimpanKunciHasilTidakPasti,
  kunci,
  queryClient,
  daftarKunciKueri,
  muatUlang = muatUlangKueriAktif,
  opsi,
  buatCatatan,
} = {}) {
  if (!penyimpan.ambil(kunci)) return { berhasil: true };
  const sesi = penyimpan.sesi();
  penyimpan.ubah(kunci, { sedangMuatUlang: true, galatMuatUlang: '' });
  try {
    await muatUlang(queryClient, daftarKunciKueri, opsi);
  } catch (err) {
    const pesan = pesanGalatMuatUlang(err);
    // Sesi berganti selagi memuat ulang: kunci bernama sama kini milik akun lain dan tidak disentuh.
    if (penyimpan.sesi() !== sesi) return { berhasil: false, pesan };
    penyimpan.ubah(kunci, { sedangMuatUlang: false, galatMuatUlang: pesan });
    return { berhasil: false, pesan };
  }
  if (penyimpan.sesi() !== sesi) return { berhasil: false, pesan: '' };
  // Entri dibaca ulang: jawaban pasti dapat melepasnya selagi memuat ulang, dan catatan tidak diperlukan lagi.
  const entri = penyimpan.ambil(kunci);
  if (!entri) return { berhasil: true };
  penyimpan.pasangCatatan(kunci, { konteks: entri.konteks, ...(buatCatatan?.(entri) ?? {}) });
  penyimpan.lepas(kunci);
  return { berhasil: true };
}

/**
 * Menyatukan hasil mutasi dengan kunci sasaran:
 * - hasil belum pasti: kunci dipasang;
 * - jawaban pasti (sukses atau galat berkode/berpesan dari server): kunci dilepas;
 * - `sesi` yang sudah usang (permintaan dikirim sebelum keluar atau masuk): diabaikan seluruhnya.
 */
export function catatHasilMutasiPadaKunci({
  penyimpan = penyimpanKunciHasilTidakPasti, kunci, hasilTidakPasti, pesan = '', konteks = null, sesi,
}) {
  if (sesi !== undefined && sesi !== penyimpan.sesi()) return;
  if (hasilTidakPasti) {
    penyimpan.pasang(kunci, { pesan, konteks });
  } else {
    penyimpan.lepas(kunci);
    penyimpan.hapusCatatan(kunci);
  }
}

/**
 * Hook kunci hasil belum pasti untuk satu sasaran.
 * `daftarKunciKueri`: kunci kueri AKTIF di halaman yang harus dimuat ulang sebelum kirim ulang.
 * `buatCatatan`: isi tambahan catatan sesudah muat ulang (mis. perbandingan data server dengan isian).
 */
export function useKunciHasilTidakPasti(kunci, {
  daftarKunciKueri, buatCatatan, penyimpan = penyimpanKunciHasilTidakPasti,
} = {}) {
  const queryClient = useQueryClient();
  const ambilPotret = useCallback(() => (kunci ? penyimpan.ambil(kunci) : null), [kunci, penyimpan]);
  const entri = useSyncExternalStore(penyimpan.langgan, ambilPotret, ambilPotret);
  const ambilCatatan = useCallback(() => (kunci ? penyimpan.ambilCatatan(kunci) : null), [kunci, penyimpan]);
  const catatan = useSyncExternalStore(penyimpan.langgan, ambilCatatan, ambilCatatan);
  const tutupCatatan = useCallback(() => { penyimpan.hapusCatatan(kunci); }, [kunci, penyimpan]);

  const pasang = useCallback((pesan) => {
    if (kunci) penyimpan.pasang(kunci, { pesan });
  }, [kunci, penyimpan]);

  const catatHasil = useCallback(({ hasilTidakPasti, pesan, konteks, sesi }) => {
    if (kunci) catatHasilMutasiPadaKunci({ penyimpan, kunci, hasilTidakPasti, pesan, konteks, sesi });
  }, [kunci, penyimpan]);

  const muatUlang = useCallback(() => muatUlangLaluBukaKunci({
    penyimpan, kunci, queryClient, daftarKunciKueri, buatCatatan,
  }), [penyimpan, kunci, queryClient, daftarKunciKueri, buatCatatan]);

  return {
    entri,
    catatan: entri ? null : catatan,
    tutupCatatan,
    terkunci: Boolean(entri),
    sedangMuatUlang: Boolean(entri?.sedangMuatUlang),
    galatMuatUlang: entri?.galatMuatUlang || '',
    pasang,
    catatHasil,
    muatUlang,
  };
}
