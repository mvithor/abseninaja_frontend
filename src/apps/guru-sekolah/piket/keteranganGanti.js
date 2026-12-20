// Penggantian pada jawaban lama (jadwal hari ini, roster, dan daftar id absensi): `{ peran, pihak_lain, jadwal_ids? }`.
// Tanpa penggantian semua fungsi mengembalikan nilai kosong, jadi layar tidak berubah.

export const digantikan = (p) => p?.peran === 'DIGANTIKAN';

/** `meta` roster atau daftar id. `digantikan_oleh` hanya dikirim roster bagi guru yang digantikan. */
export const gantiDariMeta = (meta) => {
  if (meta?.digantikan_oleh) return { ...meta.penggantian, peran: 'DIGANTIKAN', pihak_lain: meta.digantikan_oleh };
  return meta?.penggantian ?? null;
};

/** Dari beberapa sumber: yang menyatakan digantikan didahulukan. */
export const gabungGanti = (...daftar) => daftar.find(digantikan) ?? daftar.find((p) => p?.peran) ?? null;

const nama = (p) => p?.pihak_lain?.nama || 'guru lain';

/** Disebut hanya bila penggantian tidak mencakup seluruh jam blok. */
const jamSebagian = (p, jadwalIds) => {
  const ke = (jadwalIds ?? []).flatMap((id, i) => (p?.jadwal_ids?.includes(id) ? [i + 1] : []));
  return ke.length && ke.length < jadwalIds.length ? ` pada jam ke ${ke.join(', ')}` : '';
};

/** Baris keterangan pendek di daftar jadwal. */
export const ringkasGanti = (p, jadwalIds) => {
  if (digantikan(p)) return `Digantikan ${nama(p)}${jamSebagian(p, jadwalIds)}`;
  return p?.peran === 'PENGGANTI' ? `Menggantikan ${nama(p)}${jamSebagian(p, jadwalIds)}` : '';
};

/** Keterangan layar isian. */
export const teksGanti = (p, jadwalIds) => {
  if (digantikan(p)) return `Sesi ini digantikan oleh ${nama(p)}${jamSebagian(p, jadwalIds)}. Absensi dan jurnal hanya dapat dilihat.`;
  return p?.peran === 'PENGGANTI' ? `Sesi penggantian: menggantikan ${nama(p)}${jamSebagian(p, jadwalIds)}.` : '';
};

/** Alasan hanya baca; '' = boleh menulis. */
export const alasanDigantikan = (p, jadwalIds) => (digantikan(p) ? teksGanti(p, jadwalIds) : '');
