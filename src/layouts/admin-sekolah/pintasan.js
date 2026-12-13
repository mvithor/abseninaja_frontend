// Pintasan "/" untuk memfokuskan kolom cari (hal 6 dan 13).

/** Elemen yang sedang menerima ketikan atau lapisan terbuka: "/" di sana bukan pintasan. */
export const sedangMengetik = (el) => Boolean(el) && (
  el.isContentEditable === true
  || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)
  || Boolean(el.closest?.('[role="dialog"], [role="menu"], [role="listbox"]'))
);

export const pintasanCari = (e) => (
  e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.defaultPrevented && !sedangMengetik(e.target)
);
