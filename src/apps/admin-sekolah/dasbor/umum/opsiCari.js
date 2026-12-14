// Pencarian di dropdown: judul kelompok ikut tampil bila cocok sendiri atau punya anggota yang cocok.
export const rapikanCari = (teks) => String(teks ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

export function saringOpsi(opsi, kata) {
  const cari = rapikanCari(kata);
  if (!cari) return opsi;
  const cocok = (o) => rapikanCari(o.teks).includes(cari);
  const kepala = (o) => o.jenis === 'grup' || o.jenis === 'judul';
  return opsi.filter((o, i) => {
    if (cocok(o)) return true;
    if (!kepala(o)) return false;
    for (let j = i + 1; j < opsi.length && !kepala(opsi[j]); j += 1) if (cocok(opsi[j])) return true;
    return false;
  });
}
