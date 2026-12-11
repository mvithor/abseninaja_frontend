// Pilihan tampilan halaman Agenda Akademik (Bulan atau Tabel) yang diingat di peramban.
// Penyimpanan bisa tidak ada atau menolak (mode privat, kebijakan peramban), jadi semuanya dibungkus try/catch
// dan kegagalan tidak pernah sampai ke pengguna: tampilan bawaan dipakai.

export const KUNCI_TAMPILAN = 'agenda-akademik:tampilan';
export const TAMPILAN_BAWAAN = 'bulan';
// Tahun menyusul pada rilis berikutnya (K-C); nilai tersimpan yang tidak dikenal diabaikan.
export const TAMPILAN_TERSEDIA = Object.freeze(['bulan', 'tabel']);

/** Isi kontrol segmen. Tahun sudah tampil tetapi nonaktif sampai tampilannya ada. */
export const PILIHAN_TAMPILAN = Object.freeze([
  { nilai: 'bulan', label: 'Bulan', tersedia: true },
  { nilai: 'tahun', label: 'Tahun', tersedia: false },
  { nilai: 'tabel', label: 'Tabel', tersedia: true },
]);

/** Penyimpanan lokal peramban, atau undefined bila tidak dapat dipakai. */
export function penyimpanLokal() {
  try {
    return globalThis.localStorage ?? undefined;
  } catch {
    return undefined;
  }
}

/** `kunci` bawaan milik admin sekolah; halaman lain (mis. libur nasional super admin) memakai kuncinya sendiri. */
export function bacaTampilan(penyimpan = penyimpanLokal(), kunci = KUNCI_TAMPILAN) {
  try {
    const nilai = penyimpan?.getItem(kunci);
    return TAMPILAN_TERSEDIA.includes(nilai) ? nilai : TAMPILAN_BAWAAN;
  } catch {
    return TAMPILAN_BAWAAN;
  }
}

export function simpanTampilan(nilai, penyimpan = penyimpanLokal(), kunci = KUNCI_TAMPILAN) {
  if (!TAMPILAN_TERSEDIA.includes(nilai)) return false;
  try {
    penyimpan?.setItem(kunci, nilai);
    return Boolean(penyimpan);
  } catch {
    return false;
  }
}

/** Nilai tampilan yang boleh dipilih, atau null bila tidak ada atau belum tersedia (mis. Tahun). */
export function terimaTampilan(nilai) {
  return PILIHAN_TAMPILAN.some((p) => p.nilai === nilai && p.tersedia) ? nilai : null;
}
