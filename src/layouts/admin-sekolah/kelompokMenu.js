// Grup sidebar admin dibaca langsung dari data menu (`navlabel` memulai grup). Butir sebelum grup pertama (Dashboard)
// berada di grup tanpa label. Menu yang masuk sudah disaring gerbang fitur dan halaman (susunMenuPortal).

export function kelompokkanMenu(menuItems) {
  const grup = [{ label: null, items: [] }];
  (Array.isArray(menuItems) ? menuItems : []).forEach((item) => {
    if (item.subheader) grup.push({ label: item.subheader, items: [] });
    else grup[grup.length - 1].items.push(item);
  });
  return grup.filter((g) => g.items.length > 0);
}

/** Aturan tautan sama dengan NavItem lama: kosong atau '#' berarti baris tanpa rute. */
export const punyaRute = (item) => Boolean(item?.href) && item.href !== '#';
