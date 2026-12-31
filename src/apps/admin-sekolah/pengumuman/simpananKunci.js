// Kunci percobaan kirim yang hasilnya belum pasti, supaya bertahan melewati muat ulang. Per tab (sessionStorage), per akun
// dan sekolah. Isinya hanya sidik badan dan kunci acak, bukan judul atau isi pengumuman. Keluar akun mengosongkannya.

const AWALAN = 'abseninaja:kunci-pengumuman';

/** null bila akunnya belum diketahui: kunci hanya di memori. */
export function simpananKunci(userId, sekolahId) {
  if (!userId) return null;
  const nama = `${AWALAN}:${userId}:${sekolahId ?? '-'}`;
  return {
    baca() {
      try {
        const nilai = JSON.parse(globalThis.sessionStorage.getItem(nama));
        const sah = nilai !== null && typeof nilai === 'object' && !Array.isArray(nilai)
          && Object.values(nilai).every((k) => typeof k === 'string');
        return sah ? nilai : {};
      } catch {
        return {};
      }
    },
    tulis(isi) {
      try {
        if (Object.keys(isi).length === 0) globalThis.sessionStorage.removeItem(nama);
        else globalThis.sessionStorage.setItem(nama, JSON.stringify(isi));
      } catch {
        // Penyimpanan ditolak peramban: kunci tetap ada di memori untuk halaman ini.
      }
    },
  };
}
