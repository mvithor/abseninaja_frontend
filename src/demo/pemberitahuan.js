// Pesan dari adapter ke lapisan tampilan demo, untuk tulisan yang layarnya tidak menampilkan galat sendiri.
let pendengar = null;

export const umumkan = (teks) => pendengar?.(teks);

/** Mengembalikan fungsi untuk berhenti mendengar. */
export function dengarkan(fn) {
  pendengar = fn;
  return () => {
    if (pendengar === fn) pendengar = null;
  };
}
