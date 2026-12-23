// Tetangga Tab sebuah kontrol di dalam dialognya, untuk popup yang dipasang di luar dialog (portal).
const BISA_FOKUS = 'a[href], button, input, textarea, select, [tabindex]';

export function tetanggaFokus(asal, mundur, dokumen = globalThis.document) {
  if (!asal) return null;
  const akar = asal.closest?.('[role="dialog"]') ?? dokumen?.body;
  const semua = [...(akar?.querySelectorAll(BISA_FOKUS) ?? [])].filter((e) => (
    !e.disabled && e.getAttribute('tabindex') !== '-1' && !e.closest('[inert]') && e.getClientRects().length > 0
    // Satu kelompok radio hanya punya satu perhentian Tab: yang tercentang.
    && !(e.type === 'radio' && !e.checked && e.name && akar.querySelector(`input[type="radio"][name="${e.name}"]:checked`))
  ));
  const i = semua.indexOf(asal);
  return i < 0 ? null : semua[(i + (mundur ? -1 : 1) + semua.length) % semua.length];
}
