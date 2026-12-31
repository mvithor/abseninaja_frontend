// Bacaan Tugas, Penilaian, dan Nilai berbagi batas 120 per menit per akun. Daftar dan tabel disimpan sebentar supaya
// bolak-balik kelas, tab, dan lembar nilai tidak memintanya lagi. Tulisan lewat apiPenilaian menandai bacaan kelompoknya
// ('tugas' atau 'sesi') basi, dan bacaan basi dibuang saat layarnya dibuka, sehingga angka sebelum simpan tidak tampil.
// Data murid tetap hanya di memori: keluar, ganti akun, sekolah, atau persona mengosongkan cache (utils/cacheSesi).

/** Selama ini bacaan dipakai lagi tanpa meminta; perubahan dari perangkat lain terlihat sesudahnya. */
export const SEGAR_MS = 60_000;
/** Lama bacaan yang sudah ditinggalkan masih disimpan. */
export const SIMPAN_MS = 5 * 60_000;

const tulisan = { tugas: 0, sesi: 0 };

export const catatTulis = (kelompok) => { tulisan[kelompok] = Date.now(); };

export const basi = (kelompok, diperbarui) => diperbarui <= tulisan[kelompok];

/** Opsi kueri baca satu kelompok. */
export const opsiSegar = (kelompok) => ({
  gcTime: SIMPAN_MS,
  staleTime: (kueri) => (basi(kelompok, kueri.state.dataUpdatedAt) ? 0 : SEGAR_MS),
});

/**
 * Dipanggil sekali saat layar dibuka: bacaan yang ditulisi sesudah diambil dibuang (yang sedang diamati dibiarkan).
 * Jawaban 400 (kategori yang belum dikenal server) dibiarkan, supaya tidak diminta lagi tiap kali dibuka.
 * @param {(queryKey: unknown[]) => 'tugas'|'sesi'} kelompokDari
 */
export const buangBasi = (klien, queryKey, kelompokDari) => klien?.removeQueries({
  queryKey,
  predicate: (kueri) => kueri.getObserversCount() === 0 && kueri.state.error?.response?.status !== 400
    && basi(kelompokDari(kueri.queryKey), kueri.state.dataUpdatedAt),
});
