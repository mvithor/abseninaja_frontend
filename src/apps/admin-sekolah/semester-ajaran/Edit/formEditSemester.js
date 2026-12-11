/**
 * Keputusan murni form ubah semester (W-1).
 *
 * Penyebab W-1: bawaan `data: tahunRows = []` membuat larik baru tiap render, sehingga efek "reset tahun ajaran bila tidak
 * ada di opsi" berjalan tiap render; bila detail semester tiba lebih dulu daripada daftar tahun ajaran, opsi masih kosong
 * dan pilihan dikosongkan. Sekarang isi awal form dihitung SEKALI, sesudah detail (potret segar) dan daftar tahun ajaran
 * sama-sama selesai dimuat, sehingga hasilnya sama untuk semua urutan kedatangan; tidak ada efek yang mengubah isian.
 */

/** Larik kosong tetap (bukan `[]` baru tiap render). */
export const TAHUN_AJARAN_KOSONG = Object.freeze([]);

export const CATATAN_TAHUN_TERKUNCI = (
  'Tahun ajaran semester ini terkunci atau tidak tersedia lagi. Pilih tahun ajaran yang terbuka sebelum menyimpan.'
);

/** Opsi tahun ajaran terbuka (`is_locked` false, atau tidak dikirim oleh endpoint dropdown lama). */
export function opsiTahunAjaranEdit(tahunRows) {
  return (Array.isArray(tahunRows) ? tahunRows : [])
    .filter((x) => x && x.id != null && (x.is_locked === false || x.is_locked === undefined))
    .map((x) => ({ value: x.id, label: x.tahun_ajaran ?? '' }));
}

/** Daftar tahun ajaran sudah selesai (berhasil atau gagal sesudah percobaan ulang). */
export const tahunAjaranSelesai = (status) => status === 'success' || status === 'error';

/** Kunci dan opsi kueri daftar tahun ajaran di form ubah: selalu dimuat ulang saat layar dipasang (cache lama tidak dipakai). */
export const KUNCI_TAHUN_AJARAN_DROPDOWN = Object.freeze(['tahun-ajaran-dropdown']);
export const OPSI_KUERI_TAHUN_EDIT = Object.freeze({ refetchOnMount: 'always', staleTime: 0 });

/** Batas hitungan pembaruan saat layar dipasang (dari `queryClient.getQueryState`); data sebelum batas ini dianggap basi. */
export const batasPembaruanTahun = (keadaanKueri) => ({
  data: Number.isFinite(keadaanKueri?.dataUpdateCount) ? keadaanKueri.dataUpdateCount : 0,
  galat: Number.isFinite(keadaanKueri?.errorUpdateCount) ? keadaanKueri.errorUpdateCount : 0,
});

/**
 * HIGH-2: daftar tahun ajaran boleh dipakai untuk isi awal form hanya bila jawaban SESUDAH layar dipasang sudah tiba
 * (berhasil atau gagal), tidak sedang memuat. Cache dari layar lain (`dataUpdateCount` <= batas) tidak dihitung.
 */
export function tahunAjaranSegar({ status, fetchStatus, dataUpdateCount = 0, errorUpdateCount = 0, batas = null } = {}) {
  if (fetchStatus !== 'idle') return false;
  const b = batas ?? { data: 0, galat: 0 };
  if (status === 'success') return dataUpdateCount > b.data;
  if (status === 'error') return errorUpdateCount > b.galat;
  return false;
}

/**
 * Status layar tunggu form ubah: potret detail belum ada = status potret; potret ada tetapi daftar tahun ajaran belum segar =
 * `luring` bila kuerinya terjeda, selain itu `memuat` (LOW-6).
 */
export function statusTungguEditSemester({ adaPotret = false, statusPotret = 'memuat', tahunSiap = false, fetchStatusTahun } = {}) {
  if (!adaPotret) return statusPotret;
  if (tahunSiap) return 'siap';
  return fetchStatusTahun === 'paused' ? 'luring' : 'memuat';
}

/** Isi awal form dari potret detail dan kueri tahun ajaran yang sudah segar (M7: `tahunBerhasil` dari status kueri). */
export function isiAwalDariKueriTahun(detail, kueriTahun) {
  return isiAwalFormEditSemester(detail, {
    opsiTahun: opsiTahunAjaranEdit(kueriTahun?.data ?? TAHUN_AJARAN_KOSONG),
    tahunBerhasil: kueriTahun?.status === 'success',
  });
}

/**
 * Isi awal form dari detail semester.
 * - Semester terkunci: tahun ajaran dipertahankan (hanya boleh dibuka kuncinya; backend menolak perubahan lain).
 * - Daftar tahun ajaran berhasil dimuat dan tahun ajaran semester tidak ada di opsi terbuka: dikosongkan dengan catatan,
 *   agar admin memilih tahun ajaran terbuka (backend menolak semester di tahun ajaran terkunci).
 * - Daftar tahun ajaran gagal dimuat: tahun ajaran dipertahankan (tidak ada dasar untuk mengosongkannya).
 */
export function isiAwalFormEditSemester(detail, { opsiTahun = TAHUN_AJARAN_KOSONG, tahunBerhasil = false } = {}) {
  const tahunId = detail?.tahun_ajaran_id || detail?.TahunAjaran?.id || '';
  const terkunci = detail?.is_locked === true;
  const tidakAdaDiOpsi = Boolean(tahunId) && !opsiTahun.some((o) => o.value === tahunId);
  const kosongkan = !terkunci && tahunBerhasil && tidakAdaDiOpsi;
  return {
    semesterData: {
      semester: detail?.semester || '',
      tahun_ajaran_id: kosongkan ? '' : tahunId,
      is_aktif: detail?.is_aktif === true ? 'true' : 'false',
      is_locked: terkunci ? 'true' : 'false',
      tanggal_mulai: detail?.tanggal_mulai || '',
      tanggal_selesai: detail?.tanggal_selesai || '',
    },
    catatanTahun: kosongkan ? CATATAN_TAHUN_TERKUNCI : '',
  };
}

/**
 * Opsi yang ditampilkan Select: bila tahun ajaran terpilih tidak ada di opsi terbuka (semester terkunci, daftar gagal
 * dimuat, atau daftar berubah sesudah form dibuka), tahun ajaran itu tetap ditampilkan agar nilainya tidak hilang diam-diam.
 */
export function opsiTahunTampil(opsiTahun, tahunTerpilih, labelSaatIni) {
  if (!tahunTerpilih || opsiTahun.some((o) => o.value === tahunTerpilih)) return opsiTahun;
  return [...opsiTahun, { value: tahunTerpilih, label: labelSaatIni || 'Tahun ajaran saat ini' }];
}
