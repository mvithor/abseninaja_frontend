/** Parameter alamat peninggalan tautan lama; `siswa` memuat id murid, jadi tidak ditinggalkan di riwayat peramban. */
const USANG = ['siswa', 'buat'];

/** Alamat tanpa parameter usang. `search` dikembalikan apa adanya bila tidak memuatnya. */
export const alamatTanpaSisaLama = (pathname, search) => {
  const params = new URLSearchParams(search);
  if (!USANG.some((kunci) => params.has(kunci))) return `${pathname}${search}`;
  USANG.forEach((kunci) => params.delete(kunci));
  const sisa = params.toString();
  return sisa ? `${pathname}?${sisa}` : pathname;
};
