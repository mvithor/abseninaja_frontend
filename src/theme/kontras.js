// Hitungan kontras WCAG 2.1 untuk warna `#RRGGBB`.

const kanal = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

const luminans = (hex) => {
  const [r, g, b] = kanal(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export function rasioKontras(a, b) {
  const [terang, gelap] = [luminans(a), luminans(b)].sort((x, y) => y - x);
  return (terang + 0.05) / (gelap + 0.05);
}

/** Warna `depan` beropasitas `alfa` yang ditumpuk di atas `latar`. */
export function tumpukWarna(depan, latar, alfa) {
  const b = kanal(latar);
  return `#${kanal(depan)
    .map((v, i) => Math.round(v * alfa + b[i] * (1 - alfa)).toString(16).padStart(2, '0'))
    .join('')}`;
}

/**
 * Warna tulisan untuk status `nama` di atas semua `daftarLatar`: warna utamanya bila mencapai 4,5:1, selain itu
 * `text.primary`. Warna peringatan pada mode terang selalu jatuh ke `text.primary`.
 */
export function warnaTeksStatus(palette, nama, daftarLatar) {
  const { main } = palette[nama];
  return daftarLatar.every((latar) => rasioKontras(main, latar) >= 4.5) ? main : palette.text.primary;
}

/** Gaya `sx` untuk tulisan di atas latar muda status `nama`: warna `nada` bila mencapai 4,5:1, selain itu `text.primary`. */
export const teksDiLatarMuda = (nama, nada = 'main') => ({ palette }) =>
  rasioKontras(palette[nama][nada], palette[nama].light) >= 4.5 ? palette[nama][nada] : palette.text.primary;
