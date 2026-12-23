// Kontrak menu Pengguna (tanpa React), supaya bisa diuji dengan node:test. Path server hanya ditulis di sini.
// Semua kalimat tanpa kata "Anda".

export const jalurPengguna = (userId) => `/api/v1/admin-sekolah/users/${userId}`;
export const jalurSandiPengguna = (userId) => `${jalurPengguna(userId)}/sandi`;

// Super admin: admin satu sekolah.
export const jalurAdminSekolah = (sekolahId) => `/api/v1/super-admin/sekolah/${sekolahId}/admin`;
export const jalurSandiAdminSekolah = (sekolahId, userId) => `${jalurAdminSekolah(sekolahId)}/${userId}/sandi`;

/** Badan PUT /users/:id: hanya nama dan email. Tanpa kunci password, supaya sandi akun tidak ikut berubah. */
export const badanUbahPengguna = ({ name, email }) => ({
  name: String(name ?? '').trim(),
  email: String(email ?? '').trim(),
});

export const badanSandi = ({ sandiBaru }) => ({ sandi_baru: sandiBaru });

export const PESAN_AKUN = Object.freeze({
  UBAH_SUKSES: 'Data pengguna berhasil diperbarui.',
  UBAH_GAGAL: 'Terjadi kesalahan saat memperbarui pengguna.',
  UBAH_TANPA_JAWABAN: 'Tidak ada jawaban dari server. Periksa koneksi lalu coba lagi.',
  SANDI_GAGAL: 'Terjadi kesalahan saat mengatur ulang sandi.',
  SANDI_BELUM_TERSEDIA: 'Atur ulang sandi belum tersedia di server. Sandi tidak berubah.',
  SANDI_TANPA_JAWABAN: 'Tidak ada jawaban dari server, sehingga hasilnya belum pasti. Kirim ulang untuk memastikan.',
});

export const pesanSandiBerhasil = (nama) => `Sandi akun ${nama} berhasil diatur ulang. Akun itu keluar dari semua perangkat.`;

/**
 * Teks galat dari server apa adanya: larik `errors`, lalu `msg`, lalu `message`. '' bila server tidak mengirimnya,
 * atau untuk 5xx ("Internal Server Error"), supaya pemanggil memakai kalimat cadangan bahasa Indonesia.
 */
export const pesanServer = (error) => {
  if (error?.response?.status >= 500) return '';
  const data = error?.response?.data;
  if (Array.isArray(data?.errors) && data.errors.length > 0) {
    return data.errors.map((e) => e?.message ?? e).join(', ');
  }
  return [data?.msg, data?.message].find((teks) => typeof teks === 'string' && teks.trim()) ?? '';
};

export const pesanGalatUbah = (error) =>
  pesanServer(error) || (error?.response ? PESAN_AKUN.UBAH_GAGAL : PESAN_AKUN.UBAH_TANPA_JAWABAN);

export function pesanGalatSandiAkun(error) {
  const dariServer = pesanServer(error);
  if (dariServer) return dariServer;
  if (!error?.response) return PESAN_AKUN.SANDI_TANPA_JAWABAN;
  // Server lama belum punya rutenya: jawabannya 404 tanpa `msg`.
  return error.response.status === 404 ? PESAN_AKUN.SANDI_BELUM_TERSEDIA : PESAN_AKUN.SANDI_GAGAL;
}
