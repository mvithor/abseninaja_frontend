// Pengelompokan menu sidebar menurut desain (hal 6). Fungsi murni: menerima menu yang SUDAH disaring gerbang fitur
// (susunMenuPortal) dan hanya mengatur urutan serta grupnya. Tidak ada item yang boleh hilang di sini: yang tidak
// disebut masuk "Manajemen" atau tetap di grup subjudulnya.
import { AKAR_ADMIN } from '../../theme/admin/rute.js';

const rute = (ekor) => `${AKAR_ADMIN}/${ekor}`;
const href = (nilai) => (item) => item.href === nilai;
const judul = (nilai) => (item) => item.title === nilai;

/** Urutan item persis seperti gambar di hal 6. */
export const GRUP_TETAP = Object.freeze([
  {
    label: 'Harian',
    cocok: [
      href(AKAR_ADMIN), href(rute('absensi-siswa')), href(rute('absensi')), judul('Pesan'), href(rute('pengumuman')),
    ],
  },
  {
    label: 'Data sekolah',
    cocok: [
      href(rute('identitas-sekolah')), href(rute('siswa')), href(rute('siswa/nonaktif')), href(rute('wali-siswa')),
      href(rute('alumni')),
    ],
  },
]);

export const LABEL_MANAJEMEN = 'Manajemen';
// Subjudul lama yang isinya memang tersebar ke tiga grup desain. Subjudul lain (PPDB) menjadi grup sendiri.
const SUBJUDUL_DILEBUR = Object.freeze(['Dashboard Admin Sekolah', 'ABSENINAJA']);

export function kelompokkanMenu(menuItems) {
  const daftar = Array.isArray(menuItems) ? menuItems : [];
  const manajemen = [];
  const tambahan = [];
  const bebas = [];
  let sasaran = manajemen;
  daftar.forEach((item) => {
    if (item.subheader) {
      if (SUBJUDUL_DILEBUR.includes(item.subheader)) sasaran = manajemen;
      else {
        const grup = { label: item.subheader, items: [] };
        tambahan.push(grup);
        sasaran = grup.items;
      }
      return;
    }
    bebas.push({ item, sasaran });
  });

  const terpakai = new Set();
  const tetap = GRUP_TETAP.map(({ label, cocok }) => ({
    label,
    items: cocok.flatMap((uji) => {
      const temuan = bebas.find(({ item }) => !item.children && !terpakai.has(item) && uji(item));
      if (!temuan) return [];
      terpakai.add(temuan.item);
      return [temuan.item];
    }),
  }));
  bebas.filter(({ item }) => !terpakai.has(item)).forEach(({ item, sasaran: tujuan }) => tujuan.push(item));

  return [...tetap, { label: LABEL_MANAJEMEN, items: manajemen }, ...tambahan].filter((grup) => grup.items.length > 0);
}

/** Aturan tautan sama dengan NavItem lama: kosong atau '#' berarti baris tanpa rute. */
export const punyaRute = (item) => Boolean(item?.href) && item.href !== '#';

export const memuatRute = (item, jalur) => (
  item.href === jalur || (item.children ?? []).some((anak) => memuatRute(anak, jalur))
);

/** Menu tempat hitungan izin menunggu ditampilkan. */
export const adalahMenuPerizinan = (item) => (
  (item?.children ?? []).some((anak) => anak.href === rute('perizinan-siswa'))
);
