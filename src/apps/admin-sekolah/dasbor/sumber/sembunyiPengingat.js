// Banner penyiapan yang ditutup: disimpan di perangkat per akun dan sekolah. Isinya HANYA nomor langkah yang belum selesai
// saat ditutup; tidak ada token, nama, atau data sekolah. Satu-satunya berkas dasbor yang memakai penyimpanan peramban.

const AWALAN = 'abseninaja:pengingat-penyiapan';

/** null bila akunnya belum diketahui: tidak ada yang disimpan. */
export const kunciSembunyi = (userId, sekolahId) => (userId ? `${AWALAN}:${userId}:${sekolahId ?? '-'}` : null);

const nomorSah = (nilai) => Array.isArray(nilai) && nilai.every(Number.isInteger);

export const samaDaftar = (a, b) => Boolean(a && b) && a.length === b.length && a.every((n, i) => n === b[i]);

// Penyimpanan bisa ditolak peramban (mode privat, kuota). Banner tetap bisa ditutup untuk halaman ini.
export function bacaSembunyi(kunci) {
  if (!kunci) return null;
  try {
    const nilai = JSON.parse(globalThis.localStorage.getItem(kunci));
    return nomorSah(nilai) ? nilai : null;
  } catch {
    return null;
  }
}

export function simpanSembunyi(kunci, nomor) {
  if (!kunci || !nomorSah(nomor)) return;
  try {
    globalThis.localStorage.setItem(kunci, JSON.stringify(nomor));
  } catch {
    // Diabaikan: lihat di atas.
  }
}

export function hapusSembunyi(kunci) {
  if (!kunci) return;
  try {
    globalThis.localStorage.removeItem(kunci);
  } catch {
    // Diabaikan: lihat di atas.
  }
}
