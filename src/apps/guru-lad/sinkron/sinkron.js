// Sinkron kelas dan murid dari Abseninaja (operasional.MD 28.5). Tanpa React dan tanpa axios supaya aturannya teruji
// dengan `node --test` memakai QueryClient sungguhan (lihat sinkron.test.js).
//
// Satu kueri TanStack per akun menjadi satu-satunya jalan memanggil sinkron: permintaan yang sedang berjalan dipakai
// bersama (pasang ulang StrictMode, pindah halaman), hasilnya segar selama jeda server (5 menit), dan fokus jendela atau
// jaringan kembali tidak memicunya. Muat ulang daftar dilakukan di `queryFn`, jadi tepat sekali per jawaban.

/** Sama dengan pembatas server: pemanggilan biasa di bawah umur ini hanya dijawab `dilewati`. */
const UMUR_SEGAR_MS = 5 * 60 * 1000;
const TUNGGU_BAWAAN_DETIK = 5;
const TUNGGU_MAKS_DETIK = 60;

const KUNCI_DAFTAR = ['lad', 'kelas'];

/** Sengaja di luar awalan daftar kelas: memuat ulang daftar tidak boleh mengulang sinkron. */
export const kunciSinkron = (userId) => ['lad', 'sinkron', userId ?? null];

/**
 * Perlu memanggil sinkron? Server harus menyatakan `sinkron`, dan tidak menyatakan `izin.buat_kelas: true` (hanya guru
 * mandiri yang mendapatnya, 28.7.1). Peran tidak dilihat: tanpa `izin`, jawaban sinkron yang menentukan.
 */
export const perluSinkron = ({ kemampuan, izin }) => (
  Array.isArray(kemampuan)
  && kemampuan.includes('sinkron')
  && izin?.buat_kelas !== true
);

const bukanSekolahAbsenin = (hasil) => hasil?.terhubung === false && hasil.alasan === 'SEKOLAH_MANDIRI';

/**
 * Tombol dan keterangan sinkron boleh tampil? Selalu pada akun yang dinyatakan server tidak boleh membuat kelas. Tanpa
 * pernyataan itu akunnya dapat saja guru mandiri, jadi menunggu jawaban yang bukan `SEKOLAH_MANDIRI`, atau kegagalan
 * (supaya terbaca dan dapat dicoba lagi).
 */
export const tampilkanSinkron = ({ izin, hasil, pernahGagal }) => (
  izin?.buat_kelas === false
  || (!bukanSekolahAbsenin(hasil) && (Boolean(hasil) || pernahGagal))
);

/**
 * Jawaban penuh selalu memuat ulang daftar: hitungannya tidak mencatat perubahan nama atau NIS murid maupun kelas yang
 * tersambung lagi. Jawaban `dilewati` dan tidak terhubung tanpa rincian kelas tidak mengubah apa pun.
 */
export const perluMuatUlang = (hasil) => Boolean(
  hasil && hasil.dilewati === false && (hasil.terhubung || hasil.kelas),
);

/** Lama menunggu menurut `Retry-After` (detik). */
export function detikTunggu(error) {
  const nilai = Number(error?.response?.headers?.['retry-after']);
  if (!Number.isFinite(nilai) || nilai <= 0) return TUNGGU_BAWAAN_DETIK;
  return Math.min(nilai, TUNGGU_MAKS_DETIK);
}

const sedangBerjalan = (error) => error?.response?.status === 409 && error.response.data?.kode === 'SINKRON_BERJALAN';

const tungguDetik = (detik) => new Promise((selesai) => { setTimeout(selesai, detik * 1000); });

/**
 * Putaran sinkron yang sedang menunggu jawaban server, per QueryClient lalu per akun. Hanya hidup selama permintaannya
 * berjalan: begitu jawabannya tiba (atau gagal) putaran itu dibuang, jadi tidak ada yang menumpuk. Kelas yang keluar dari
 * daftar menunggu saat putaran berjalan dicatat di putarannya, supaya jawaban yang tiba belakangan tidak
 * menghidupkannya lagi. Sinkron yang dimulai sesudahnya memakai putaran baru yang kosong, jadi kelas yang terputus lagi tetap
 * dapat dilaporkan.
 */
const putaranAktif = new WeakMap();

const putaranAkun = (qc, userId, buat = false) => {
  let peta = putaranAktif.get(qc);
  if (!peta && buat) { peta = new Map(); putaranAktif.set(qc, peta); }
  const kunci = userId ?? null;
  let himpunan = peta?.get(kunci);
  if (!himpunan && buat) { himpunan = new Set(); peta.set(kunci, himpunan); }
  return { peta, kunci, himpunan };
};

const tanpaKelas = (daftar, kelasId) => daftar.filter((k) => Number(k?.kelas_mapel_id) !== Number(kelasId));

/**
 * Opsi kueri sinkron. `kirim(paksa)` memanggil rute; `sesi()` bernomor lain sesudah keluar atau masuk akun, sehingga
 * jawaban yang terlambat tidak menyentuh daftar akun berikutnya.
 *
 * Hasil: badan jawaban server; `{ berjalan: true }` bila sinkron lain sedang berjalan; `null` bila rutenya tidak ada.
 */
export function opsiSinkron({
  qc, userId, kirim, sesi, paksa = false, jeda = tungguDetik,
}) {
  return {
    queryKey: kunciSinkron(userId),
    queryFn: async () => {
      const awal = sesi();
      // Bacaan daftar yang masih berjalan dibatalkan dulu: tanpa itu muat pertama (belum berdata) dipakai lagi oleh
      // invalidasi, padahal ia dapat dibaca sebelum sinkron menulis.
      const muatUlang = async () => {
        if (sesi() !== awal) return;
        await qc.cancelQueries({ queryKey: KUNCI_DAFTAR });
        qc.invalidateQueries({ queryKey: KUNCI_DAFTAR });
      };
      // Kelas yang dikeluarkan dari daftar menunggu selagi permintaan ini berjalan (lihat `keluarkanDariMenunggu`).
      const putaran = { dikeluarkan: new Set() };
      putaranAkun(qc, userId, true).himpunan.add(putaran);
      try {
        const hasil = await kirim(paksa);
        if (perluMuatUlang(hasil)) await muatUlang();
        return sesi() === awal ? saringDikeluarkan(hasil, putaran.dikeluarkan) : hasil;
      } catch (error) {
        // Server yang tidak punya rutenya, atau sumbernya gagal dipasang: sama seperti tanpa kemampuan sinkron.
        if (error?.response?.status === 404) return null;
        if (!sedangBerjalan(error)) {
          // Habis waktu di klien: server mungkin sudah menulis sebagian atau seluruhnya (28.5), jadi daftar dibaca lagi.
          if (error?.code === 'ECONNABORTED') await muatUlang();
          throw error;
        }
        // Bukan galat bagi guru: tunggu sinkron yang lain, lalu baca daftarnya. Rute sinkron tidak dikirim ulang.
        await jeda(detikTunggu(error));
        await muatUlang();
        return { berjalan: true };
      } finally {
        const { peta, kunci, himpunan } = putaranAkun(qc, userId);
        himpunan?.delete(putaran);
        if (himpunan?.size === 0) peta.delete(kunci);
      }
    },
    // Putaran yang belum selesai dilanjutkan pada pembukaan berikutnya (server juga tidak membatasinya). Sekolah
    // mandiri tidak berubah selama sesi, jadi tidak ditanyakan lagi.
    staleTime: paksa ? 0 : (query) => {
      const data = query.state.data;
      if (bukanSekolahAbsenin(data)) return Infinity;
      return data?.berjalan || data?.selesai === false ? 0 : UMUR_SEGAR_MS;
    },
    gcTime: Infinity,
    retry: false,
    // Saat luring permintaan gagal dan diberitahukan, tidak dijeda lalu terkirim sendiri.
    networkMode: 'always',
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  };
}

/** Jawaban tanpa kelas yang dikeluarkan selama putarannya berjalan; objek yang sama bila tidak ada yang terbuang. */
function saringDikeluarkan(hasil, dikeluarkan) {
  const daftar = hasil?.menunggu_konfirmasi;
  if (!dikeluarkan.size || !Array.isArray(daftar)) return hasil;
  const sisa = daftar.filter((k) => !dikeluarkan.has(Number(k?.kelas_mapel_id)));
  return sisa.length === daftar.length ? hasil : { ...hasil, menunggu_konfirmasi: sisa };
}

/**
 * Sinkron paksa di luar tombolnya. Sinkron yang sedang berjalan ditunggu dulu: tanpa itu `fetchQuery` memakai
 * permintaan tersebut bersama dan paksaannya hilang. Bila akun keluar atau berganti selama menunggu, paksaannya
 * dibatalkan (hasil `null`): tidak ada yang dikirim atau ditulis untuk sesi sesudahnya.
 */
export async function sinkronPaksa(alat) {
  const queryKey = kunciSinkron(alat.userId);
  const awal = alat.sesi();
  if (alat.qc.isFetching({ queryKey, exact: true })) await alat.qc.fetchQuery(opsiSinkron(alat)).catch(() => {});
  if (alat.sesi() !== awal) return null;
  return alat.qc.fetchQuery(opsiSinkron({ ...alat, paksa: true }));
}

/**
 * Kelas yang sudah tersambung kembali keluar dari daftar `menunggu_konfirmasi` pada jawaban sinkron yang tersimpan, supaya
 * keterangan "Menunggu persetujuan" tidak tampil berdampingan dengan hasil sambung kembali. Hanya menulis cache (tanpa
 * permintaan, tanpa memicu sinkron lagi): kelas lain yang masih menunggu tetap tercatat. Jawaban yang belum ada atau tidak
 * memuat daftar itu dibiarkan, dan `masihSah` false (sesi sudah berganti) berarti tidak menulis apa pun.
 *
 * Sinkron yang sedang berjalan (jawabannya diambil sebelum kelas ini tersambung) mencatat kelas ini juga, dan menyaringnya
 * dari jawabannya sendiri saat tiba; tanpa itu jawaban yang terlambat menimpa penghapusan di atas.
 */
export function keluarkanDariMenunggu({
  qc, userId, kelasId, masihSah = () => true,
}) {
  if (!masihSah()) return;
  if (Number.isFinite(Number(kelasId))) putaranAkun(qc, userId).himpunan?.forEach((putaran) => putaran.dikeluarkan.add(Number(kelasId)));
  qc.setQueryData(kunciSinkron(userId), (lama) => {
    const daftar = lama?.menunggu_konfirmasi;
    if (!Array.isArray(daftar)) return lama;
    const sisa = tanpaKelas(daftar, kelasId);
    return sisa.length === daftar.length ? lama : { ...lama, menunggu_konfirmasi: sisa };
  });
}

/** Isi jawaban yang perlu dibaca guru. */
export function ringkasHasil(hasil) {
  return {
    belumSelesai: hasil?.selesai === false,
    gagal: (hasil?.gagal ?? []).map((g) => [g.nama_kelas, g.mapel].filter(Boolean).join(' · ')),
    menunggu: (hasil?.menunggu_konfirmasi ?? []).map((k) => ({ id: k.kelas_mapel_id, nama: k.nama_kelas })),
    peringatan: (hasil?.peringatan ?? []).map((p) => (p.jumlah ? `${p.pesan} (${p.jumlah})` : p.pesan)),
  };
}

export const PESAN_KOSONG_BAWAAN = 'Belum ada kelas. Pilih Tambah Kelas lalu isi daftar murid, struktur TP, dan nilainya, atau Impor dari Blanko bila nilai sudah ada di Excel.';

const PESAN_ALASAN = {
  SEKOLAH_MANDIRI: 'Belum ada kelas. Sekolah ini memakai layanan mandiri, jadi tidak ada kelas yang diambil dari Abseninaja.',
  TANPA_SEMESTER_AKTIF: 'Belum ada kelas. Di Abseninaja belum ada semester aktif. Kelas muncul setelah admin sekolah mengaktifkan semester.',
  TANPA_PENUGASAN_BERJADWAL: 'Belum ada kelas. Pada semester aktif belum ada jadwal mengajar untuk akun ini. Kelas muncul setelah admin sekolah mengisi jadwal di Abseninaja.',
};

/**
 * Keterangan Beranda tanpa kelas. `bolehBuat`: tombol Tambah Kelas dan Impor tampil; `sinkron`: akun ini mengambil kelas
 * dari Abseninaja. Tombol yang disembunyikan tidak pernah disebut.
 */
export function pesanKosongKelas({
  bolehBuat, sinkron, alasan, memuat = false,
}) {
  if (sinkron && memuat) return 'Mengambil kelas dari Abseninaja.';
  const khusus = sinkron ? PESAN_ALASAN[alasan] : undefined;
  if (bolehBuat) return khusus ? `${khusus} Kelas juga dapat dibuat lewat Tambah Kelas.` : PESAN_KOSONG_BAWAAN;
  if (khusus) return khusus;
  return sinkron
    ? 'Belum ada kelas. Kelas dibuat otomatis dari jadwal Abseninaja.'
    : 'Belum ada kelas. Kelas dibuat otomatis dari jadwal Abseninaja, tetapi pengambilan jadwal belum tersedia di server ini.';
}
