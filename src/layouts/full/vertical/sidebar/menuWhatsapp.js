/**
 * Penyaring murni menu sidebar admin sekolah untuk menyembunyikan cabang WhatsApp
 * (Login WhatsApp, Template Pesan WA, Kategori Template WA, dan sub-menu terkait)
 * ketika layanan WhatsApp tidak resmi dinonaktifkan (`aktif === false`) atau sakelar menu di bawah mati.
 */

/**
 * Sakelar menu WhatsApp tidak resmi di web (keputusan pemilik, 29 Des). `false`: semua pintu masuk (sidebar, kerangka
 * admin, pencarian) disembunyikan; rute dan halamannya tetap ada. Ubah ke `true` untuk menampilkannya lagi.
 */
export const TAMPILKAN_MENU_WHATSAPP = false;

export const HREF_MENU_WHATSAPP = Object.freeze(new Set([
  '/dashboard/admin-sekolah/whatsapp',
  '/dashboard/admin-sekolah/wa-template',
  '/dashboard/admin-sekolah/kategori-template',
]));

const adalahItemWhatsapp = (item) => {
  if (!item || typeof item !== 'object') return false;
  if (item.fiturWhatsapp === true) return true;
  if (typeof item.href === 'string' && HREF_MENU_WHATSAPP.has(item.href)) return true;
  return false;
};

/**
 * Menyaring daftar menu secara rekursif saat `sembunyikanWhatsapp` bernilai `true`.
 * Menu non-WhatsApp (seperti `Notifikasi Aplikasi`) tetap utuh.
 */
export function saringMenuWhatsapp(menuItems, { sembunyikanWhatsapp = false } = {}) {
  if (!Array.isArray(menuItems)) return [];
  if (!sembunyikanWhatsapp) return menuItems;

  const hasil = [];
  for (const item of menuItems) {
    if (adalahItemWhatsapp(item)) continue;
    if (Array.isArray(item.children)) {
      const anakTersaring = saringMenuWhatsapp(item.children, { sembunyikanWhatsapp: true });
      if (anakTersaring.length === 0) continue;
      hasil.push({ ...item, children: anakTersaring });
    } else {
      hasil.push(item);
    }
  }
  return hasil;
}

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

/**
 * Menu portal admin sekolah (M7): saring menu berfitur (`requiredFitur`), cabang WhatsApp bila
 * nonaktif atau sakelar menunya mati, lalu menu tanpa halaman. `tampilkanWhatsapp` hanya diisi uji.
 * `SidebarItems` memanggil fungsi ini, jadi aturan penyaringan diuji di sini.
 */
export function susunMenuAdminSekolah(menu, {
  fiturEnabledMap = {}, whatsappNonaktif = false, tampilkanWhatsapp = TAMPILKAN_MENU_WHATSAPP,
} = {}) {
  if (!Array.isArray(menu)) return [];
  const sembunyikanWhatsapp = !tampilkanWhatsapp || whatsappNonaktif === true;
  return saringMenuTanpaHalaman(
    saringMenuWhatsapp(saringMenuFitur(menu, fiturEnabledMap), { sembunyikanWhatsapp }),
  );
}
