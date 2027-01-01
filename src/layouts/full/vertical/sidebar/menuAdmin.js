/**
 * Item ber-`requiredFitur` hanya tampil bila fiturnya menyala, di tingkat mana pun. `judulTanpaFitur` mengganti nama
 * induk saat fiturnya mati ("Kelas dan jurusan" menjadi "Kelas").
 */
function saringMenuFitur(menu, fiturEnabledMap) {
  return menu.flatMap((item) => {
    if (item?.requiredFitur && !fiturEnabledMap[item.requiredFitur]) return [];
    const tanpa = item?.judulTanpaFitur;
    const dasar = tanpa && !fiturEnabledMap[tanpa.fitur] ? { ...item, title: tanpa.judul } : item;
    return [Array.isArray(dasar?.children) ? { ...dasar, children: saringMenuFitur(dasar.children, fiturEnabledMap) } : dasar];
  });
}

/** Item tanpa halaman (href kosong atau '#') tidak tampil; induk yang tidak tersisa anaknya ikut tersembunyi. */
export function saringMenuTanpaHalaman(menu) {
  return menu.flatMap((item) => {
    if (Array.isArray(item?.children)) {
      const children = saringMenuTanpaHalaman(item.children);
      return children.length ? [{ ...item, children }] : [];
    }
    if (item?.navlabel) return [item];
    return item?.href && !item.href.includes('#') ? [item] : [];
  });
}

/** Menyaring menu berfitur dan menu tanpa halaman. */
export function susunMenuAdminSekolah(menu, { fiturEnabledMap = {} } = {}) {
  if (!Array.isArray(menu)) return [];
  return saringMenuTanpaHalaman(saringMenuFitur(menu, fiturEnabledMap));
}
