// Penjaga pindah halaman yang dipicu kode (bukan klik tautan), mis. beralih portal dari menu akun. Aplikasi memakai
// BrowserRouter (tanpa useBlocker), jadi halaman yang punya isian belum dikirim mendengar peristiwa ini, menahannya
// (`preventDefault`), lalu menjalankan `lanjut` sesudah pengguna setuju. Tanpa pendengar yang menahan, langsung jalan.
export const PERISTIWA_PINDAH = 'abseninaja:pindah';

export function mintaPindah(lanjut) {
  const peristiwa = new CustomEvent(PERISTIWA_PINDAH, { cancelable: true, detail: { lanjut } });
  if (window.dispatchEvent(peristiwa)) lanjut();
}
