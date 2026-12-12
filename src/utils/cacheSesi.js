// Isi cache TanStack (data kueri dan mutasi, termasuk mutasi terjeda) milik sesi masuk yang membuatnya.
// Satu pendengar pada store menjangkau semua jalur yang mengakhiri sesi tanpa muat ulang halaman: keluar,
// keluar paksa, `?expired`, dan masuk akun lain.

/** @returns fungsi untuk melepas pendengar. */
/** `saatBerakhir` (opsional) dipanggil sesudah cache dikosongkan, untuk membuang keadaan lain milik sesi (mis. tenggat). */
export function pasangPembersihCacheSesi({ store, queryClient, saatBerakhir }) {
  let sebelumnya = store.getState().user;
  return store.subscribe(() => {
    const kini = store.getState().user;
    const berakhir = Boolean(sebelumnya?.accessToken)
      && (!kini?.accessToken || kini.userId !== sebelumnya.userId);
    sebelumnya = kini;
    if (berakhir) {
      queryClient.clear();
      saatBerakhir?.();
    }
  });
}
