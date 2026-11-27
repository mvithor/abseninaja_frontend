/**
 * Penyaring murni menu sidebar admin sekolah untuk menyembunyikan cabang WhatsApp
 * (Login WhatsApp, Template Pesan WA, Kategori Template WA, dan sub-menu terkait)
 * ketika layanan WhatsApp tidak resmi dinonaktifkan (`aktif === false`).
 */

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
 * Menu portal admin sekolah (M7): saring menu berfitur (`requiredFitur`) lalu cabang WhatsApp bila nonaktif.
 * `SidebarItems` memanggil fungsi ini, jadi aturan penyaringan diuji di sini.
 */
export function susunMenuAdminSekolah(menu, { fiturEnabledMap = {}, whatsappNonaktif = false } = {}) {
  if (!Array.isArray(menu)) return [];
  const tersaringFitur = menu.filter((item) => !item?.requiredFitur || Boolean(fiturEnabledMap[item.requiredFitur]));
  return saringMenuWhatsapp(tersaringFitur, { sembunyikanWhatsapp: whatsappNonaktif === true });
}
