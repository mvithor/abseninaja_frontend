// Satu pembuat opsi kueri per endpoint dropdown admin sekolah. Tiga endpoint, tiga kunci, tiga bentuk data:
//
//   kelas   GET /api/v1/admin-sekolah/dropdown/kelas      ['kelasOptions']        [{ id (kelas), nama_kelas, ... }]
//   tingkat GET /api/v1/admin-sekolah/tingkat             ['tingkatOptions']      [{ id (tingkat), nama_tingkat, ... }]
//   rekap   GET /api/v1/admin-sekolah/wali-kelas/by-kelas ['rekapKelasOptions']   [{ nama_kelas, ... }] urut menurut tingkat
//
// Sebelumnya ketiganya memakai ['kelasOptions'] sehingga layar yang membuka Tambah Kelas lebih dulu membaca ID tingkat sebagai
// ID kelas dari cache. Layar tidak lagi menulis `queryKey` sendiri; opsi tambahan (staleTime, enabled, ...) diteruskan lewat `lebih`.

export const KUNCI_KELAS_DROPDOWN = Object.freeze(['kelasOptions']);
export const KUNCI_TINGKAT = Object.freeze(['tingkatOptions']);
export const KUNCI_REKAP_KELAS = Object.freeze(['rekapKelasOptions']);

export const JALUR_KELAS_DROPDOWN = '/api/v1/admin-sekolah/dropdown/kelas';
export const JALUR_TINGKAT = '/api/v1/admin-sekolah/tingkat';
export const JALUR_REKAP_KELAS = '/api/v1/admin-sekolah/wali-kelas/by-kelas';

const daftar = (nilai) => (Array.isArray(nilai) ? nilai : []);

/** GET dropdown kelas: ID adalah ID kelas. Melempar bila GET gagal; hasilnya selalu larik. Dipakai juga oleh layar yang memuat imperatif. */
export const ambilKelasDropdown = async (klien) => daftar((await klien.get(JALUR_KELAS_DROPDOWN)).data?.data);

/** GET tingkat kelas: ID adalah ID tingkat (bukan kelas). */
export const ambilTingkat = async (klien) => daftar((await klien.get(JALUR_TINGKAT)).data?.data);

/**
 * Urutan tingkat dari TOKEN pertama nama kelas ("VII A", "VIIIB", "IX 1"). Token utuh dicocokkan terpanjang dulu: "VIII" tidak
 * boleh terbaca "VII". Di luar VII, VIII, IX: 99 (di akhir).
 */
export const tingkatDariNama = (nama) => {
  const cocok = /^\s*(VIII|VII|IX)(?![IVX])/i.exec(String(nama ?? ''));
  if (!cocok) return 99;
  return { VII: 7, VIII: 8, IX: 9 }[cocok[1].toUpperCase()];
};

/** GET daftar kelas untuk rekap absensi global, diurutkan menurut tingkat lalu nama. */
export const ambilRekapKelas = async (klien) => {
  const baris = daftar((await klien.get(JALUR_REKAP_KELAS)).data?.data).map((satu) => ({ ...satu, nama_kelas: String(satu?.nama_kelas ?? '') }));
  return baris.sort((a, b) => (tingkatDariNama(a.nama_kelas) - tingkatDariNama(b.nama_kelas)) || a.nama_kelas.localeCompare(b.nama_kelas));
};

/** Dropdown kelas: ID adalah ID kelas. */
export const opsiKelasDropdown = (klien, lebih = {}) => ({
  queryKey: [...KUNCI_KELAS_DROPDOWN],
  queryFn: () => ambilKelasDropdown(klien),
  ...lebih,
});

/** Tingkat kelas: ID adalah ID tingkat (bukan kelas). */
export const opsiTingkat = (klien, lebih = {}) => ({
  queryKey: [...KUNCI_TINGKAT],
  queryFn: () => ambilTingkat(klien),
  ...lebih,
});

/** Daftar kelas untuk rekap absensi global, diurutkan menurut tingkat lalu nama. Tanpa `id` kelas. */
export const opsiRekapKelas = (klien, lebih = {}) => ({
  queryKey: [...KUNCI_REKAP_KELAS],
  queryFn: () => ambilRekapKelas(klien),
  ...lebih,
});

/** Setelah kelas dibuat, diubah, dihapus, atau diluluskan: dropdown kelas dan daftar rekap ditandai usang. */
export function usangkanOpsiKelas(queryClient) {
  queryClient?.invalidateQueries({ queryKey: [...KUNCI_KELAS_DROPDOWN] });
  queryClient?.invalidateQueries({ queryKey: [...KUNCI_REKAP_KELAS] });
}

/** Setelah wali kelas dibuat, diubah, atau dihapus: opsi rekap disusun backend dari baris wali kelas, jadi ditandai usang. */
export function usangkanOpsiRekap(queryClient) {
  queryClient?.invalidateQueries({ queryKey: [...KUNCI_REKAP_KELAS] });
}

/** Setelah tingkat dibuat, diubah, atau dihapus. */
export function usangkanOpsiTingkat(queryClient) {
  queryClient?.invalidateQueries({ queryKey: [...KUNCI_TINGKAT] });
}
