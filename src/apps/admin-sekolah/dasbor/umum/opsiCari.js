// Pencarian di dropdown. Judul kelompok yang tampil hanya karena anggotanya cocok menjadi penanda saja (tidak bisa
// dipilih atau disorot): kalau tidak, Enter sesudah mengetik nama satu kelas memilih seluruh tingkatnya.
const tanpaAksen = (teks) => String(teks ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const rapikanCari = (teks) => tanpaAksen(teks).trim();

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

/**
 * Ketik huruf di daftar tanpa kolom cari, seperti `select`: indeks pilihan berawalan `ketikan`, atau -1. Satu huruf
 * (atau huruf sama yang diulang) pindah ke yang berikutnya; ketikan yang memanjang boleh tetap di sorotan.
 */
export function sorotAwalan(dapatDipilih, sorot, ketikan) {
  const ketik = tanpaAksen(ketikan);
  if (!ketik) return -1;
  const ulang = [...ketik].every((h) => h === ketik[0]);
  const awalan = ulang ? ketik[0] : ketik;
  const mulai = Math.max(0, ulang ? sorot + 1 : sorot);
  for (let n = 0; n < dapatDipilih.length; n += 1) {
    const i = (mulai + n) % dapatDipilih.length;
    if (tanpaAksen(dapatDipilih[i].teks).trimStart().startsWith(awalan)) return i;
  }
  return -1;
}
