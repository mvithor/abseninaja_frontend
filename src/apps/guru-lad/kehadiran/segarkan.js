// Penyegaran kehadiran satu kelas dari Abseninaja (operasional.MD 28.5 dan 28.12.8). Tanpa React dan tanpa axios supaya
// aturannya teruji dengan `node --test` (lihat segarkan.test.js).
//
// Satu putaran paling banyak mengirim dua permintaan (yang kedua hanya sesudah `dilewati`), dan tidak ada galat yang
// dikirim ulang sendiri. Putaran berikutnya hanya lahir dari tab dibuka, jendela kembali fokus, atau tombol. Tab yang
// ditinggalkan atau disembunyikan membatalkan jeda yang sedang ditunggu beserta kelanjutannya.

import { adalahHasilTidakPasti, teksServerAman } from '../../../utils/hasilTidakPasti.js';
import { jedaBisaBatal } from '../sambungan/sambungan.js';
import { detikTunggu } from '../sinkron/sinkron.js';

/** Sama dengan jeda server per kelas; dipakai bila `coba_lagi_detik` tidak ada. */
const JEDA_BAWAAN_DETIK = 15;
const JEDA_MAKS_DETIK = 60;
/** Jendela yang kembali fokus tidak memicu putaran baru sebelum jarak ini lewat sejak putaran sebelumnya selesai. */
const JARAK_OTOMATIS_MS = 10_000;

export const bolehSegarkan = (kelas, kemampuan) => Boolean(
  kelas?.jenis === 'NYATA' && kelas.sumber === 'ABSENIN' && !kelas.sambungan?.lepas_pada
  && kemampuan?.includes('kehadiran'),
);

const detikCoba = (nilai) => {
  const n = Number(nilai);
  if (!Number.isFinite(n)) return JEDA_BAWAAN_DETIK;
  return Math.min(Math.max(n, 1), JEDA_MAKS_DETIK);
};

const akhiriKalimat = (teks) => (/[.!?]$/.test(teks) ? teks : `${teks}.`);
const pesanServer = (error, cadangan = 'Server belum dapat memprosesnya') => (
  akhiriKalimat(teksServerAman(error?.response?.data?.msg) ?? cadangan)
);

const info = (teks) => ({ severity: 'info', teks });
const peringatan = (teks) => ({ severity: 'warning', teks });

const BARU_SAJA = 'Kehadiran baru saja diperbarui dari permintaan lain. Bila belum lengkap, pilih Perbarui kehadiran sebentar lagi.';
const SEDANG_BERJALAN = 'Pembaruan lain sedang berjalan. Data kelas dimuat ulang; bila belum lengkap, pilih Perbarui kehadiran sebentar lagi.';

/**
 * Satu penyegar untuk satu kelas dan satu akun.
 *
 * - `kirim()` memanggil rute penyegaran; `sinkronPaksa()` menjalankan sinkron dengan `paksa`.
 * - `muatUlang()` memuat ulang data kelas; `aksesBerubah()` membaca ulang ping sesudah 403.
 * - `sesi()` bernomor lain sesudah keluar atau masuk akun; `masihDibuka()` false bila halamannya sudah pindah kelas.
 *   Keduanya diperiksa sesudah setiap tunggu, sehingga jawaban yang terlambat tidak menyentuh apa pun.
 * - `jalankan({ otomatis: true })`: pemicu dari jendela yang kembali fokus, ditahan `JARAK_OTOMATIS_MS` menurut
 *   `sekarang()`. Putaran yang jedanya dibatalkan tidak dihitung.
 * - `tinggalkan()` dipanggil saat tab Kehadiran ditinggalkan atau tab peramban disembunyikan; `jalankan()` berikutnya
 *   membatalkan keadaan itu. Muat ulang yang batal karenanya dilakukan pada putaran sesudahnya.
 * - `keadaan()` dan `langgan()` untuk `useSyncExternalStore`: `{ memuat, catatan, disegarkanPada, henti }`. `henti`:
 *   jawaban server menyatakan kelas ini tidak dapat disegarkan, jadi tidak dipanggil lagi.
 */
export function buatPenyegar({
  kirim, sinkronPaksa, muatUlang: muat, aksesBerubah = () => {}, sesi, masihDibuka = () => true, jeda = jedaBisaBatal,
  sekarang = Date.now,
}) {
  let keadaan = {
    memuat: false, catatan: null, disegarkanPada: null, henti: false,
  };
  const pendengar = new Set();
  let sudahSinkron = false;
  let ditinggalkan = false;
  let pembatal = null;
  /** Data mungkin sudah berubah di server, tetapi muat ulangnya batal bersama jedanya. */
  let belumDimuat = false;
  /** Saat putaran terakhir yang tuntas selesai; null: belum ada, jadi pemicu otomatis tidak ditahan. */
  let selesaiPada = null;
  let dibatalkan = false;

  const muatUlang = () => { belumDimuat = false; muat(); };

  /** Tunggu `detik`; false bila tabnya ditinggalkan atau disembunyikan, sebelum atau selagi menunggu. */
  const tunggu = async (detik) => {
    if (!ditinggalkan) {
      pembatal = new AbortController();
      const { signal } = pembatal;
      await jeda(detik, signal);
      pembatal = null;
      if (!signal.aborted) return true;
    }
    belumDimuat = true;
    dibatalkan = true;
    return false;
  };

  const ubah = (bagian) => {
    keadaan = { ...keadaan, ...bagian };
    pendengar.forEach((fn) => fn());
  };

  /** Sinkron paksa paling banyak sekali per kelas selama halaman terbuka. `awalan`: apa yang membuatnya perlu. */
  const sinkronSekali = async (awalan, severity, masihSah) => {
    const pesan = (teks, jenis = severity) => ubah({ catatan: { severity: jenis, teks: `${awalan} ${teks}` } });
    if (sudahSinkron) {
      pesan('Pilih Perbarui dari Abseninaja untuk mencoba lagi.', 'warning');
      return;
    }
    sudahSinkron = true;
    pesan('Memperbarui kelas dari Abseninaja.');
    try {
      const hasil = await sinkronPaksa();
      if (!masihSah()) return;
      if (hasil?.berjalan) {
        sudahSinkron = false;
        pesan('Pembaruan lain sedang berjalan; coba lagi sebentar.');
        return;
      }
      pesan('Kelas sudah diperbarui dari Abseninaja.');
    } catch {
      if (masihSah()) pesan('Pembaruan dari Abseninaja gagal. Pilih Perbarui dari Abseninaja untuk mencoba lagi.', 'warning');
    }
  };

  const tanganiGalat = async (error, masihSah) => {
    if (adalahHasilTidakPasti(error)) {
      const alasan = error.response
        ? pesanServer(error)
        : 'Tidak dapat terhubung ke server atau server terlalu lama menjawab.';
      ubah({ catatan: peringatan(`Kehadiran belum dapat diperbarui. ${alasan} Data yang tampil tetap dipakai.`) });
      // Server mungkin sudah menyalin sebelum jawabannya hilang.
      muatUlang();
      return;
    }
    const status = error?.response?.status;
    const kode = error?.response?.data?.kode;
    if (status === 409 && kode === 'SINKRON_BERJALAN') {
      ubah({ catatan: info(SEDANG_BERJALAN) });
      if (!await tunggu(detikTunggu(error))) {
        ubah({ catatan: null });
        return;
      }
      if (masihSah()) muatUlang();
      return;
    }
    if (status === 409 && kode === 'KELAS_LEPAS') {
      muatUlang();
      await sinkronSekali(pesanServer(error, 'Kelas ini terputus dari Abseninaja'), 'warning', masihSah);
      return;
    }
    if (status === 429) {
      ubah({ catatan: peringatan('Server sedang sibuk, jadi kehadiran belum diperbarui. Coba lagi sebentar.') });
      return;
    }
    let catatan = peringatan(`Kehadiran tidak dapat diperbarui. ${pesanServer(error)}`);
    if (kode === 'SEMESTER_TIDAK_AKTIF') {
      catatan = info('Kelas ini bukan pada semester yang sedang aktif, jadi kehadirannya tidak diperbarui lagi dari Abseninaja.');
    } else if (status === 404 && kode === 'TIDAK_DITEMUKAN') {
      catatan = info('Penyegaran kehadiran belum tersedia di server ini.');
    }
    ubah({ catatan, henti: [403, 404, 409, 422].includes(status) });
    if (status === 403) aksesBerubah(); else muatUlang();
  };

  const putaran = async (masihSah) => {
    let jawaban = await kirim();
    if (!masihSah()) return;
    const pernahDilewati = jawaban?.dilewati === true;
    if (pernahDilewati) {
      if (!await tunggu(detikCoba(jawaban.coba_lagi_detik))) return;
      if (!masihSah()) return;
      jawaban = await kirim();
      if (!masihSah()) return;
    }
    if (jawaban?.dilewati === true) {
      ubah({ catatan: info(BARU_SAJA) });
      muatUlang();
      return;
    }
    if (jawaban?.dilewati !== false) {
      ubah({ catatan: peringatan('Jawaban server tidak dikenali, jadi belum pasti apakah kehadiran sudah diperbarui.') });
      muatUlang();
      return;
    }
    const daftar = (jawaban.peringatan ?? []).map((p) => (p.jumlah ? `${p.pesan} (${p.jumlah})` : p.pesan));
    ubah({
      disegarkanPada: jawaban.disegarkan_pada ?? null,
      catatan: daftar.length ? info(`Catatan dari Abseninaja: ${daftar.join('; ')}.`) : null,
    });
    if (belumDimuat || pernahDilewati || jawaban.pertemuan_dibuat || jawaban.disimpan || jawaban.dihapus) muatUlang();
    if (jawaban.murid_belum_tersalin > 0) {
      await sinkronSekali(`${jawaban.murid_belum_tersalin} murid punya isian di Abseninaja yang belum tersalin.`, 'info', masihSah);
    }
  };

  return {
    keadaan: () => keadaan,
    langgan: (fn) => { pendengar.add(fn); return () => { pendengar.delete(fn); }; },
    tutupCatatan: () => ubah({ catatan: null }),
    tinggalkan: () => {
      ditinggalkan = true;
      pembatal?.abort();
    },
    /** Satu putaran. Diabaikan selama putaran sebelumnya belum selesai. */
    jalankan: async ({ otomatis = false } = {}) => {
      ditinggalkan = false;
      if (keadaan.memuat || keadaan.henti) return;
      if (otomatis && selesaiPada !== null && sekarang() - selesaiPada < JARAK_OTOMATIS_MS) return;
      dibatalkan = false;
      const awal = sesi();
      const masihSah = () => sesi() === awal && masihDibuka();
      ubah({ memuat: true });
      try {
        await putaran(masihSah);
      } catch (error) {
        if (masihSah()) await tanganiGalat(error, masihSah);
      } finally {
        selesaiPada = dibatalkan ? null : sekarang();
        ubah({ memuat: false });
      }
    },
  };
}
