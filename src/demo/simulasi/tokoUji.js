// Toko karangan untuk uji: antarmuka sama dengan toko aplikasi demo (`ambil`, `ganti`, `semua`). Hanya dipakai uji.
export function buatToko(rekaman = []) {
  const peta = new Map();
  const ganti = (jalur, query, data) => {
    peta.set(`${jalur}?${query}`, { jalur, query, data: structuredClone(data) });
  };
  rekaman.forEach(([jalur, data, query = '']) => ganti(jalur, query, data));
  return {
    ambil: (jalur, query = '') => structuredClone(peta.get(`${jalur}?${query}`)?.data),
    ganti,
    semua: (awalan) => [...peta.values()].filter((r) => r.jalur.startsWith(awalan)).map((r) => structuredClone(r)),
  };
}
