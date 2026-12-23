// Aturan murni menu bertingkat: jejak halaman, akordeon, dan hitungan yang naik ke induk. Tanpa React.
import { AKAR_ADMIN, AKAR_GURU, AKAR_KEPSEK, AKAR_WAKA, rapikanJalur } from '../../theme/admin/rute.js';
import { punyaRute } from './kelompokMenu.js';

// Akar portal orang tua ditulis langsung: rute.js tidak memuatnya.
const BERANDA = new Set([AKAR_ADMIN, AKAR_KEPSEK, AKAR_GURU, AKAR_WAKA, '/dashboard/wali']);

/**
 * Simpul dari tingkat teratas sampai halaman pemilik `jalur`. Subhalaman (tambah, edit, rincian) menjadi milik menu
 * dengan awalan terpanjang, dengan `persis` false. Beranda portal hanya cocok persis: semua alamatnya berawalan sama.
 * `awalan` (opsional) pada butir: alamat lain yang juga miliknya, bila subhalamannya tidak berada di bawah `href`.
 */
export function jejakMenu(menuItems, jalur) {
  const cari = rapikanJalur(jalur).toLowerCase();
  let hasil = { simpul: [], persis: false, panjang: 0 };
  const telusuri = (daftar, atas) => daftar.forEach((item) => {
    if (item.subheader) return;
    const simpul = [...atas, item];
    if (item.children) {
      telusuri(item.children, simpul);
      return;
    }
    if (!punyaRute(item)) return;
    // Router tidak membedakan huruf besar pada alamat.
    const href = item.href.toLowerCase();
    const persis = href === cari;
    const cocok = persis ? href : !BERANDA.has(href)
      && [href, ...(item.awalan ?? [])].map((a) => a.toLowerCase()).find((a) => cari.startsWith(`${a}/`));
    if (!cocok) return;
    if (cocok.length > hasil.panjang) hasil = { simpul, persis, panjang: cocok.length };
  });
  telusuri(Array.isArray(menuItems) ? menuItems : [], []);
  return { simpul: hasil.simpul, persis: hasil.persis };
}

/** Jejak sampai simpul ber-`id` (halaman atau induk). */
export function jejakSimpul(menuItems, id) {
  for (const item of menuItems) {
    if (item.subheader) continue;
    if (item.id === id) return [item];
    const bawah = item.children ? jejakSimpul(item.children, id) : [];
    if (bawah.length) return [item, ...bawah];
  }
  return [];
}

/** Akordeon: paling banyak satu induk terbuka di antara saudaranya. */
export function alihBuka(buka, simpul, saudara) {
  const baru = new Set(buka);
  saudara.forEach((s) => baru.delete(s.id));
  if (!buka.has(simpul.id)) baru.add(simpul.id);
  return baru;
}

/** Membuka seluruh `jejak` sekaligus, dengan aturan akordeon di setiap tingkatnya. `atas`: butir tingkat pertama. */
export function bukaJejak(buka, jejak, atas) {
  const baru = new Set(buka);
  jejak.forEach((simpul, i) => {
    (i ? jejak[i - 1].children : atas).forEach((s) => baru.delete(s.id));
    baru.add(simpul.id);
  });
  return baru;
}

/** Hitungan menunggu satu simpul beserta seluruh turunannya. `hitungan`: href ke angka. */
export const jumlahSimpul = (item, hitungan) => (
  item.children
    ? item.children.reduce((total, anak) => total + jumlahSimpul(anak, hitungan), 0)
    // Lencana berupa teks (mis. "2/8") bukan jumlah yang menunggu.
    : (Number.isFinite(hitungan?.[item.href]) ? hitungan[item.href] : 0)
);
