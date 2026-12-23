// Papan ketik untuk kelompok radio: panah memindahkan fokus dan memilih; Home dan End ke ujung. Dipakai pada kelompok tombol
// ber-`role="radio"` (tingkat, lapisan, tampilan, kartu semester).
const ARAH = Object.freeze({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Home: -99, End: 99 });

export function geserRadio(e) {
  const loncat = ARAH[e.key];
  if (!loncat) return;
  const semua = [...e.currentTarget.querySelectorAll('[role=radio],[role=tab]')].filter((el) => !el.disabled);
  const sekarang = semua.indexOf(e.target.closest('[role=radio],[role=tab]'));
  if (sekarang < 0) return;
  e.preventDefault();
  const tujuan = Math.abs(loncat) === 99
    ? (loncat < 0 ? 0 : semua.length - 1)
    : (sekarang + loncat + semua.length) % semua.length;
  semua[tujuan].focus();
  semua[tujuan].click();
}
