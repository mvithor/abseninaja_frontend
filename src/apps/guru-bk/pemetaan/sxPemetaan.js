// Gaya bersama keadaan kosong dan gagal di halaman Pemetaan Murid.

/** Jarak keadaan kosong di dalam kartu (rancangan .pmt-card .em); berlaku juga di ponsel. */
export const SX_KOSONG_KARTU = { borderRadius: '0px', '& > div': { padding: '56px 20px 24px' } };

/** Tombol "Coba lagi" pada keadaan gagal berisi penuh (rancangan .btn.pri), bukan bergaris. */
export const sxAksiUtama = (t) => ({
  ...SX_KOSONG_KARTU,
  '& button': { backgroundColor: t.tombolIsi, color: '#fff', border: 0 },
  '& button:hover': { backgroundColor: t.tombolTekan },
});
