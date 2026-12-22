// Pembantu bersama simpanan tiruan. Semua perubahan lewat `toko.ganti`; data lama tidak diubah di tempat.

export const jawab = (status, data) => ({ status, data });

export const larik = (v) => (Array.isArray(v) ? v : []);

/** Badan JSON terurai; FormData atau isi lain tidak disimulasikan di sini. */
export const badanJson = (badan) => (
  badan && typeof badan === 'object' && !Array.isArray(badan)
    && !(typeof FormData !== 'undefined' && badan instanceof FormData) ? badan : null
);

/** Rekaman semua varian query untuk tepat satu jalur. */
export const rekamanDi = (toko, jalur) => toko.semua(jalur).filter((r) => r.jalur === jalur);

/** `ubah(data, query)` mengembalikan data baru, atau undefined bila rekaman itu tidak disentuh. */
export function ubahRekaman(toko, rekaman, ubah) {
  rekaman.forEach((r) => {
    const baru = ubah(r.data, r.query);
    if (baru !== undefined) toko.ganti(r.jalur, r.query, baru, r.fitur);
  });
}
