/** Dua daftar murid memuat orang yang sama (urutan diabaikan). */
export const muridSama = (a, b) => {
  const sidik = (daftar) => (daftar || []).map((s) => s.id).sort().join(',');
  return sidik(a) === sidik(b);
};
