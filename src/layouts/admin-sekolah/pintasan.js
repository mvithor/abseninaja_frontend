// Pintasan "/" untuk memfokuskan kolom cari (hal 6 dan 13).

// Kontrol MUI yang bukan tag isian (Select = role combobox, bagian pemilih tanggal = spinbutton) dan lapisan terbuka.
// Drawer sementara dan Popover MUI tidak berperan "dialog", jadi dikenali dari kelas modalnya.
const KONTROL_ATAU_LAPISAN = [
  '[role="dialog"]', '[role="alertdialog"]', '[role="menu"]', '[role="listbox"]', '[role="combobox"]', '[role="textbox"]',
  '[role="searchbox"]', '[role="spinbutton"]', '[aria-modal="true"]', '.MuiModal-root', '.MuiDrawer-modal',
].join(', ');

/** Elemen yang sedang menerima ketikan atau lapisan terbuka: "/" di sana bukan pintasan. */
export const sedangMengetik = (el) => Boolean(el) && (
  el.isContentEditable === true
  || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)
  || Boolean(el.closest?.(KONTROL_ATAU_LAPISAN))
);

export const pintasanCari = (e) => (
  e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.defaultPrevented && !sedangMengetik(e.target)
);
