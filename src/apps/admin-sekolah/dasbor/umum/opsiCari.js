// Pencarian di dropdown. Judul kelompok yang tampil hanya karena anggotanya cocok menjadi penanda saja (tidak bisa
// dipilih atau disorot): kalau tidak, Enter sesudah mengetik nama satu kelas memilih seluruh tingkatnya.
export const rapikanCari = (teks) => String(teks ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

export function saringOpsi(opsi, kata) {
  const cari = rapikanCari(kata);
  if (!cari) return opsi;
  // `q` = teks pencarian khusus (rancangan: `o.q||o.t`); tanpa itu yang dicocokkan adalah teks yang tampil.
  const cocok = (o) => rapikanCari(o.q ?? o.teks).includes(cari);
  const kepala = (o) => o.jenis === 'grup' || o.jenis === 'judul';
  return opsi.flatMap((o, i) => {
    if (cocok(o)) return [o];
    if (!kepala(o)) return [];
    for (let j = i + 1; j < opsi.length && !kepala(opsi[j]); j += 1) if (cocok(opsi[j])) return [{ ...o, jenis: 'judul' }];
    return [];
  });
}

/** Sorotan awal hasil cari: pilihan sempit dulu; yang `luas` (semua kelas, satu tingkat) hanya bila tidak ada lain. */
export const sorotAwal = (dapatDipilih) => Math.max(0, dapatDipilih.findIndex((o) => !o.luas));
