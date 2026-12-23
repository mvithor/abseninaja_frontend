// Delapan langkah panel "Siapkan sekolah": teks, syarat kuncian, dan susunan siap tampil. Tanpa React dan tanpa jaringan.
// Server hanya menyatakan langkah mana yang selesai (sumber/penyiapan.js); sisanya aturan tampilan di berkas ini.

// Kalimat peringatan yang sudah diverifikasi backend (14 Des 2026). Satu tempat supaya mudah dikoreksi.
export const PERINGATAN = Object.freeze({
  semester: 'Tanpa semester aktif, impor murid, wali kelas, jadwal, dan absen ditolak.',
  jamSekolah: 'Selama jam sekolah belum diisi, semua murid yang memindai tercatat Hadir, absen pulang ditolak, dan alpa otomatis tidak berjalan.',
  emailImpor: 'Saat impor dari Excel, email harus @gmail.com.',
  kategoriKbm: 'Slot jam pelajaran harus berkategori KBM; pada kategori lain guru dan mata pelajaran tidak ikut tersimpan.',
});

export const LANGKAH = Object.freeze([
  { n: 1, tahap: 'A', judul: 'Identitas sekolah', syarat: 'Selesai bila nama, NPSN, alamat, dan zona waktu terisi.', aksi: 'Ubah', butuh: [] },
  { n: 2, tahap: 'A', judul: 'Tahun ajaran dan semester', syarat: 'Selesai bila satu semester aktif punya tanggal mulai dan selesai.', peringatan: PERINGATAN.semester, aksi: 'Atur tahun ajaran', butuh: [1] },
  { n: 3, tahap: 'A', judul: 'Jam sekolah dan hari belajar', syarat: 'Selesai bila jam masuk, terlambat, alpa, dan pulang terisi, dan ketujuh hari ditandai.', peringatan: PERINGATAN.jamSekolah, tanda: 'Jangan dilewati', aksi: 'Atur jam sekolah', butuh: [1] },
  { n: 4, tahap: 'A', judul: 'Tingkat dan kelas', syarat: 'Jurusan ikut diisi untuk SMK. Selesai bila minimal ada satu kelas.', aksi: 'Buat kelas', butuh: [2] },
  { n: 5, tahap: 'A', judul: 'Impor murid, lalu cetak kartu', syarat: 'Selesai bila ada murid di kelas. Kartu dicetak sesudahnya.', peringatan: PERINGATAN.emailImpor, aksi: 'Impor murid', butuh: [4] },
  { n: 6, tahap: 'B', judul: 'Guru, pegawai, dan wali kelas', syarat: 'Selesai bila guru sudah diimpor.', aksi: 'Impor guru', butuh: [2] },
  { n: 7, tahap: 'B', judul: 'Mata pelajaran dan guru pengampu', syarat: 'Selesai bila tiap kelas punya mata pelajaran dan guru pengampu.', aksi: 'Atur mata pelajaran', butuh: [4, 6] },
  { n: 8, tahap: 'B', judul: 'Jam pelajaran dan jadwal', syarat: 'Selesai bila jadwal tersimpan.', peringatan: PERINGATAN.kategoriKbm, aksi: 'Atur jadwal', butuh: [7] },
]);

export const JUMLAH_LANGKAH = LANGKAH.length;

export const ALASAN_TERKUNCI = Object.freeze({
  1: 'Isi identitas sekolah dulu',
  2: 'Selesaikan tahun ajaran dulu',
  4: 'Buat kelas dulu',
  6: 'Impor guru dulu',
  7: 'Atur mata pelajaran dulu',
});

const TAHAP = Object.freeze([
  {
    kode: 'A',
    judul: 'Tahap A: absen gerbang bisa jalan',
    sub: 'Setelah langkah 5, murid sudah bisa dipindai di gerbang.',
    subSelesai: 'Murid sudah bisa dipindai di gerbang.',
  },
  {
    kode: 'B',
    judul: 'Tahap B: absensi mengajar bisa jalan',
    sub: 'Setelah langkah 8, sesi mengajar muncul di dasbor.',
    subSelesai: 'Setelah langkah 8, sesi mengajar muncul di dasbor.',
  },
]);

/** 'selesai' | 'terkunci' (dengan alasan) | 'terbuka'. Langkah yang sudah selesai tidak pernah terkunci. */
export function statusLangkah(langkah, selesai) {
  if (selesai.has(langkah.n)) return { status: 'selesai' };
  const kurang = langkah.butuh.find((n) => !selesai.has(n));
  if (kurang !== undefined) return { status: 'terkunci', alasan: ALASAN_TERKUNCI[kurang] };
  return { status: 'terbuka' };
}

/**
 * Panel siap tampil dari jawaban penyiapan `{ selesai, langkah: Set }`. null bila panel tidak boleh tampil (belum ada
 * jawaban, atau penyiapan sudah selesai).
 */
export function susunPanel(penyiapan) {
  if (!penyiapan || penyiapan.selesai) return null;
  const { langkah: selesai } = penyiapan;
  const dengan = LANGKAH.map((l) => ({ ...l, ...statusLangkah(l, selesai) }));
  const berikut = dengan.find((l) => l.status === 'terbuka')?.n ?? null;
  const tahap = TAHAP.map((t) => {
    const baris = dengan.filter((l) => l.tahap === t.kode).map((l) => ({
      ...l,
      berikut: l.n === berikut,
      tanda: l.status === 'selesai' ? 'Selesai' : l.n === berikut ? 'Langkah berikut' : (l.status === 'terbuka' && l.tanda) || null,
      peringatan: l.status === 'selesai' ? null : l.peringatan ?? null,
    }));
    const jumlah = baris.filter((l) => l.status === 'selesai').length;
    const semua = jumlah === baris.length;
    return { kode: t.kode, judul: t.judul, sub: semua ? t.subSelesai : t.sub, jumlah, total: baris.length, semua, langkah: baris };
  });
  const jumlah = selesai.size;
  const lanjutan = tahap[0].semua
    ? 'Lanjutkan tahap B agar sesi mengajar muncul di dasbor.'
    : 'Tahap A sudah cukup untuk mulai absen gerbang.';
  return { jumlah, keterangan: `${jumlah} dari ${JUMLAH_LANGKAH} langkah selesai. ${lanjutan}`, tahap };
}

/** Nomor langkah yang belum selesai; null selama jawaban penyiapan tidak ada. */
export function langkahBelum(penyiapan) {
  if (!penyiapan) return null;
  return penyiapan.selesai ? [] : LANGKAH.map((l) => l.n).filter((n) => !penyiapan.langkah.has(n));
}

const AKSI_PENGINGAT = Object.freeze({ 1: 'Isi identitas sekolah' });

/**
 * Banner untuk sekolah yang sudah berjalan. null bila tidak ada yang perlu diingatkan.
 *
 * Tanpa semester aktif (langkah 2) absen ditolak: hanya itu yang disebut dan banner tidak bisa ditutup; langkah lain
 * yang ikut "belum" tidak dihitung. `jamDiperingatkan`: spanduk jam sekolah sudah tampil, jadi langkah 3 tidak diulang.
 */
export function susunPengingat(penyiapan, { jamDiperingatkan = false } = {}) {
  const belum = langkahBelum(penyiapan);
  if (!belum?.length) return null;
  const dari = (n) => {
    const l = LANGKAH.find((x) => x.n === n);
    return { n, judul: l.judul, aksi: AKSI_PENGINGAT[n] ?? l.aksi };
  };
  if (belum.includes(2)) return { wajib: true, belum, jumlah: 1, langkah: dari(2) };
  const dihitung = belum.filter((n) => !(n === 3 && jamDiperingatkan));
  if (!dihitung.length) return null;
  const berikut = dihitung.find((n) => statusLangkah(LANGKAH.find((l) => l.n === n), penyiapan.langkah).status === 'terbuka');
  return { wajib: false, belum, jumlah: dihitung.length, langkah: dari(berikut ?? dihitung[0]) };
}
