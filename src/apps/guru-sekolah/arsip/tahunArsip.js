// Tahun ajaran pada Arsip guru. Tiga sumber (rekap, ekskul, perangkat ajar) menjawab dengan bentuk berbeda:
// rekap dan ekskul `{ id, nama, is_aktif }`, perangkat ajar `{ id, nama, aktif, jumlah }`. Semua lewat
// `petakanTahunAjaran`, jadi bagian lain hanya mengenal `{ id, nama, aktif }`. Aturan murni, tanpa impor store atau env.

const teks = (nilai) => (typeof nilai === 'string' && nilai.trim() !== '' ? nilai.trim() : null);

/** @returns {{ id: string, nama: string, aktif: boolean }|null} `null` bila bukan objek atau tanpa id. */
export function petakanTahunAjaran(tahun) {
  if (!tahun || typeof tahun !== 'object' || Array.isArray(tahun)) return null;
  const id = teks(tahun.id);
  if (!id) return null;
  return { id, nama: teks(tahun.nama) ?? '-', aktif: tahun.is_aktif === true || tahun.aktif === true };
}

/**
 * Satu pemilih untuk seluruh Arsip: gabungan daftar tahun dari semua sumber tanpa ganda (id sama), tahun aktif bila
 * salah satu sumber menyebutnya aktif, terbaru di atas. Argumen yang bukan larik diabaikan.
 */
export function gabungTahun(...daftar) {
  const peta = new Map();
  daftar.filter(Array.isArray).flat().forEach((mentah) => {
    const tahun = petakanTahunAjaran(mentah);
    if (!tahun) return;
    const ada = peta.get(tahun.id);
    peta.set(tahun.id, ada ? { ...ada, aktif: ada.aktif || tahun.aktif } : tahun);
  });
  return [...peta.values()].sort((a, b) => b.nama.localeCompare(a.nama, 'id'));
}

export const labelTahun = (tahun) => `${tahun.nama}${tahun.aktif ? ' (Aktif)' : ''}`;

/**
 * Cara satu sumber menjawab tahun terpilih. Sumber hanya diminta untuk tahun yang ada di daftarnya sendiri: tahun
 * yang bukan miliknya dijawab 404 oleh server, padahal artinya hanya "sumber ini tidak punya berkas tahun itu".
 * @param {{ dipilih: string|null, daftar: string[] }|null} sumber tahun bawaan dan id tahun milik sumber (null: belum menjawab)
 * @param {string|null} terpilih tahun yang dipilih pemilik halaman (null: ikut bawaan)
 * @returns {{ cara: 'bawaan' }|{ cara: 'param', id: string }|{ cara: 'kosong' }}
 */
export function rencanaTahun(sumber, terpilih) {
  if (!sumber?.dipilih) return { cara: 'kosong' };
  if (!terpilih || terpilih === sumber.dipilih) return { cara: 'bawaan' };
  return sumber.daftar.includes(terpilih) ? { cara: 'param', id: terpilih } : { cara: 'kosong' };
}
