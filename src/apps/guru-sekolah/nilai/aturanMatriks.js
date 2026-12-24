// Aturan murni tabel Nilai (murid x penilaian satu kategori, `GET /nilai/roster`). Satu kolom = satu sesi atau satu
// tugas, disimpan sendiri lewat `POST /nilai/submit`.
import { dilewati } from '../penilaian-bersama/aturanNilai.js';

export const KATEGORI_NILAI = Object.freeze([
  ['TUGAS_HARIAN', 'Tugas Harian', 'Tugas'], ['PRAKTIK', 'Praktik', 'Praktik'], ['TES_LISAN', 'Tes Lisan', 'Tes Lisan'],
  ['TES_TERTULIS', 'Tes Tertulis', 'Tes Tertulis'], ['PTS', 'Mid Semester (PTS)', 'PTS'], ['PAS', 'Ujian Semester (PAS)', 'PAS'],
]);
export const BIDANG_MATRIKS = Object.freeze({ angka: 'nilai', catatan: null });
export const KETERANGAN_TABEL = 'Tabel ini tidak memuat tugas proyek dan tugas susulan PTS atau PAS. Nilainya diisi di menu Penilaian.';

export const bacaKategori = (nilai) => (KATEGORI_NILAI.some(([k]) => k === nilai) ? nilai : 'TUGAS_HARIAN');
export const labelKategori = (kategori) => KATEGORI_NILAI.find(([k]) => k === kategori)?.[1] ?? '';

/** Kolom tabel. `nama` bernomor sama dengan layar murid dan PDF (urutan dari server). */
export function kolomDari(meta, kategori) {
  const pendek = KATEGORI_NILAI.find(([k]) => k === kategori)?.[2] ?? 'Nilai';
  const sesi = meta?.sesi_list ?? [];
  return sesi.map((s, i) => {
    const urutan = s.urutan ?? i + 1;
    const nama = sesi.length === 1 && (kategori === 'PTS' || kategori === 'PAS') ? pendek : `${pendek} ${urutan}`;
    return {
      id: s.id, nama, judul: s.judul ?? '', tanggal: s.tanggal ?? null, maks: s.maks ?? 100, kkm: s.kkm ?? null,
    };
  });
}

/** Murid satu kolom dalam bentuk yang dibaca aturan isian bersama. `terkunci`: sel tidak diterima penulis server. */
export const muridKolom = (baris, kolomId) => (baris ?? []).map((m) => ({
  id: m.siswa_id,
  nama: m.nama,
  angka: m.nilai_per_sesi?.[kolomId] ?? null,
  catatan: null,
  terkunci: m.bisa_diisi?.[kolomId] !== true,
}));

export const badanKolom = (writeTarget, kolomId, { entries, sebelumnya }) => ({
  write_target: writeTarget,
  [writeTarget === 'tugas_mapel' ? 'tugas_id' : 'penilaian_id']: kolomId,
  entries,
  sebelumnya,
});

/**
 * Murid yang tidak tersimpan walau jawaban 200. `nilai/submit` menjawab `dilewati: [siswa_id]`
 * (SEBAGIAN_NILAI_DILEWATI), bukan `summary.invalid` seperti dua rute simpan lain.
 */
export const idDilewati = (jawaban) => (Array.isArray(jawaban?.dilewati) ? jawaban.dilewati.map(String) : dilewati(jawaban).ids);

export const namaBerkasPdf = (meta) => `Nilai_${meta?.mata_pelajaran ?? 'Mapel'}_${meta?.kelas ?? 'Kelas'}.pdf`.replace(/\s+/g, '_');
