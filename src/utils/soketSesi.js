// Pendaftaran pemutus sambungan yang dibersihkan saat sesi berakhir atau berganti.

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
