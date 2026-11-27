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

/** Daftar tahun ajaran sudah selesai (berhasil atau gagal sesudah percobaan ulang): form boleh diisi. */
export const tahunAjaranSelesai = (status) => status === 'success' || status === 'error';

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
