// Pembentukan data halaman Nilai dari `GET /nilai-mapel/roster`: satu jenis penilaian (dan urutannya) per permintaan, tiap
// baris berisi nilai, KKTP (`kkm` di API), dan `keterangan` "Lulus" / "Tidak Lulus" / "-".

/** Angka ringkasan untuk baris yang sedang tampil. Rata-rata sederhana dari mata pelajaran yang sudah bernilai. */
export const ringkasNilai = (baris = []) => {
  const terisi = baris.filter((r) => r.nilai != null);
  return {
    total: baris.length,
    terisi: terisi.length,
    rata: terisi.length ? Math.round(terisi.reduce((a, r) => a + Number(r.nilai), 0) / terisi.length) : null,
    tercapai: baris.filter((r) => r.keterangan === 'Lulus').length,
    dibawah: baris.filter((r) => r.keterangan === 'Tidak Lulus').length,
  };
};

/** Lencana status memakai istilah rancangan. Nilai tanpa KKTP tidak boleh tertulis "Belum ada nilai". */
export const tandaNilai = ({ nilai, keterangan }) => {
  if (nilai == null) return { kelas: '', label: 'Belum ada nilai' };
  if (keterangan === 'Lulus') return { kelas: 'hadir', label: 'Tercapai' };
  if (keterangan === 'Tidak Lulus') return { kelas: 'alpa', label: 'Di bawah KKTP' };
  return { kelas: '', label: 'KKTP belum diatur' };
};

/** `rendah`: nilai terendah dulu, yang belum bernilai di akhir. Selain itu urutan dari server. */
export const urutkanNilai = (baris, cara) =>
  cara === 'rendah' ? [...baris].sort((a, b) => (a.nilai ?? Infinity) - (b.nilai ?? Infinity)) : baris;

/** Nama semester milik DATA yang tampil (bisa masih data lama saat berpindah), dicari dari opsi. */
export const semesterData = (opsi, semesterAjaranId, cadangan) =>
  Object.entries(opsi?.semester || {}).find(([, s]) => s && s.id === semesterAjaranId)?.[0] || cadangan;

/**
 * Proyek dan susulan berasal dari tugas. Posisinya dinomori ulang per murid (bukan nomor kolom guru), sehingga yang
 * ditampilkan judul tugasnya. Server yang belum mengenal keduanya membalas 400.
 */
export const berjudul = (kategori) => kategori === 'TUGAS_PROYEK' || kategori === 'TUGAS_SUSULAN';

const ASAL_SUSULAN = { PTS: 'Mid', PAS: 'Ujian Semester' };

/** "Poster Sejarah"; susulan menyebut asalnya: "Mid · Susulan Sejarah". Kosong untuk penilaian tanpa tugas. */
export const asalTugas = ({ judul, kategori_tugas: asal }) => [ASAL_SUSULAN[asal], judul].filter(Boolean).join(' · ');

/** "Tugas Harian ke-2"; PTS, PAS, Proyek, dan Susulan tanpa urutan. */
export const judulPenilaian = (kategori, meta) =>
  `${kategori}${meta?.butuh_posisi && meta.posisi_dipilih && !berjudul(meta.kategori) ? ` ke-${meta.posisi_dipilih}` : ''}`;
