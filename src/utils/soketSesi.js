// Pendaftaran pemutus soket per sesi. Modul kecil tanpa dependensi supaya `cacheSesi.js` (dimuat di entri) dapat memutus soket
// saat sesi berakhir tanpa ikut memuat `socket.io-client`: `utils/socket.js` hanya dimuat malas oleh layar yang memakainya dan
// mendaftarkan pemutusnya di sini begitu dibuat.

const pemutus = new Set();

/** @returns fungsi untuk mencabut pendaftaran. */
export function daftarkanPemutusSoket(fn) {
  pemutus.add(fn);
  return () => { pemutus.delete(fn); };
}

/** Sesi berakhir atau berganti: semua soket terdaftar diputus dan pendengar konsumennya dilepas. */
export function putuskanSoketSesi() {
  [...pemutus].forEach((fn) => {
    try {
      fn();
    } catch {
      // Satu soket yang gagal diputus tidak boleh menahan yang lain.
    }
  });
}
