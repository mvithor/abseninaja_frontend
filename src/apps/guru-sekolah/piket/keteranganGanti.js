// Penggantian pada jawaban lama (jadwal hari ini, roster, dan daftar id absensi): `{ peran, pihak_lain, jadwal_ids? }`.
// Tiap `jam[]` yang digantikan juga membawa `penggantian`; bila jam satu blok dipegang lebih dari satu kelompok, tingkat
// blok mengirim `kelompok_id` dan `pihak_lain` null, jadi namanya dibaca per jam (`per_jam`).
// Tanpa penggantian semua fungsi mengembalikan nilai kosong, jadi layar tidak berubah.

export const digantikan = (p) => p?.peran === 'DIGANTIKAN';

/** Blok jadwal: keterangan tingkat blok dilengkapi rincian per jam bila server mengirimnya. */
export const gantiBlok = (blok) => {
  const p = blok?.penggantian ?? null;
  if (!p?.peran) return p;
  const perJam = (blok.jam ?? []).flatMap((j, i) => (j?.penggantian?.peran
    ? [{ ...j.penggantian, jadwal_id: j.jadwal_id, ke: j.jam_ke ?? i + 1 }] : []));
  return perJam.length ? { ...p, per_jam: perJam } : p;
};

/** `meta` roster atau daftar id. `digantikan_oleh` hanya dikirim roster bagi guru yang digantikan. */
export const gantiDariMeta = (meta) => {
  if (meta?.digantikan_oleh) return { ...meta.penggantian, peran: 'DIGANTIKAN', pihak_lain: meta.digantikan_oleh };
  return meta?.penggantian ?? null;
};

/** Daftar id absensi, satu per jam: nama tiap jam disimpan, dan dua nama tidak diwakili salah satunya. */
export const gantiDariDaftar = (jamIds, daftar, keJam = (id) => jamIds.indexOf(id) + 1) => {
  const semua = daftar.flatMap((d, i) => {
    const p = gantiDariMeta(d?.meta);
    return p?.peran ? [{ ...p, jadwal_id: jamIds[i], ke: keJam(jamIds[i]) }] : [];
  });
  if (!semua.length) return null;
  const dasar = semua.find(digantikan) ?? semua[0];
  const perJam = semua.filter((x) => x.peran === dasar.peran);
  const banyak = new Set(perJam.map((x) => x.pihak_lain?.nama ?? null)).size > 1;
  return {
    peran: dasar.peran, kelompok_id: banyak ? null : dasar.kelompok_id ?? null, pihak_lain: banyak ? null : dasar.pihak_lain ?? null,
    jadwal_ids: perJam.map((x) => x.jadwal_id), per_jam: perJam,
  };
};

const bernamaPerJam = (p) => Boolean(p.per_jam?.some((x) => x.pihak_lain?.nama));
const lebihSatuKelompok = (p) => p.kelompok_id === null && p.pihak_lain === null;

/** Dari beberapa sumber: yang menyatakan digantikan didahulukan, lalu yang menyebut nama paling lengkap. */
export const gabungGanti = (...daftar) => {
  const ada = daftar.filter((p) => p?.peran);
  const sumber = ada.some(digantikan) ? ada.filter(digantikan) : ada;
  // Lebih dari satu kelompok tanpa rincian per jam: satu nama dari sumber lain akan menyesatkan.
  return sumber.find(bernamaPerJam) ?? sumber.find(lebihSatuKelompok) ?? sumber.find((p) => p.pihak_lain?.nama) ?? sumber[0] ?? null;
};

/** Nama pihak lain beserta jamnya. Jam disebut bila namanya lebih dari satu, atau tidak seluruh blok digantikan. */
const sebutan = (p, jadwalIds) => {
  const satu = p.pihak_lain?.nama || 'guru lain';
  const rinci = (p.per_jam ?? []).filter((x) => x.peran === p.peran);
  const perNama = new Map();
  rinci.forEach((x) => {
    const nama = x.pihak_lain?.nama || satu;
    perNama.set(nama, [...(perNama.get(nama) ?? []), x.ke]);
  });
  if (perNama.size > 1) return [...perNama].map(([nama, ke]) => `${nama} pada jam ke ${ke.join(', ')}`).join('; ');
  const nama = perNama.size ? [...perNama.keys()][0] : satu;
  const ke = rinci.length
    ? rinci.map((x) => x.ke)
    : (jadwalIds ?? []).flatMap((id, i) => (p.jadwal_ids?.includes(id) ? [i + 1] : []));
  return ke.length && ke.length < (jadwalIds?.length ?? 0) ? `${nama} pada jam ke ${ke.join(', ')}` : nama;
};

/** Baris keterangan pendek di daftar jadwal. */
export const ringkasGanti = (p, jadwalIds) => {
  if (digantikan(p)) return `Digantikan ${sebutan(p, jadwalIds)}`;
  return p?.peran === 'PENGGANTI' ? `Menggantikan ${sebutan(p, jadwalIds)}` : '';
};

/** Nama bergelar sudah berakhir titik ("S.Pd."), jadi titik kalimat tidak ditambahkan lagi. */
export const akhiriTitik = (teks) => (teks.endsWith('.') ? teks : `${teks}.`);

/** Keterangan layar isian. */
export const teksGanti = (p, jadwalIds) => {
  if (digantikan(p)) return `${akhiriTitik(`Sesi ini digantikan oleh ${sebutan(p, jadwalIds)}`)} Absensi dan jurnal hanya dapat dilihat.`;
  return p?.peran === 'PENGGANTI' ? akhiriTitik(`Sesi penggantian: menggantikan ${sebutan(p, jadwalIds)}`) : '';
};

/** Alasan hanya baca; '' = boleh menulis. */
export const alasanDigantikan = (p, jadwalIds) => (digantikan(p) ? teksGanti(p, jadwalIds) : '');
