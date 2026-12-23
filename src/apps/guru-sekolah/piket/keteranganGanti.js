// Penggantian pada jawaban lama (jadwal hari ini, roster, dan daftar id absensi): `{ peran, pihak_lain, jadwal_ids? }`.
// Tiap `jam[]` yang digantikan juga membawa `penggantian`; bila jam satu blok dipegang lebih dari satu kelompok, tingkat
// blok mengirim `kelompok_id` dan `pihak_lain` null, jadi namanya dibaca per jam (`per_jam`).
// Tanpa penggantian semua fungsi mengembalikan nilai kosong, jadi layar tidak berubah.

export const digantikan = (p) => p?.peran === 'DIGANTIKAN';

const adalahId = (x) => (typeof x === 'string' && x !== '') || (typeof x === 'number' && Number.isFinite(x));
// Duplikat dinilai menurut teksnya: 1 dan '1' sama sebagai parameter alamat dan kueri.
const daftarId = (x) => Array.isArray(x) && x.length > 0 && x.every(adalahId) && new Set(x.map(String)).size === x.length;
export const bisaIsiJam = (j) => Boolean((j?.bisa_diisi_absensi ?? j?.bisa_diisi) || (j?.bisa_diisi_jurnal ?? j?.bisa_diisi));
/** Jam yang masih punya bagian kosong DAN bagian kosong itu boleh diisi (absensi atau jurnal). */
export const perluDanBisaIsiJam = (j) => Boolean(
  (!j?.absensi_sudah_diisi && (j?.bisa_diisi_absensi ?? j?.bisa_diisi)) || (!j?.jurnal_id && (j?.bisa_diisi_jurnal ?? j?.bisa_diisi)),
);

/**
 * Jam sah dan jam digantikan satu blok jadwal hari ini (sisi guru asal). Jam sah = `jadwal_ids` blok dikurangi
 * `penggantian.jadwal_ids` (hanya bila peran DIGANTIKAN). `seluruhDigantikan`: jam sah kosong, blok hanya baca.
 * `sebagian`: ada jam sah dan ada jam digantikan. `pasti` false = data meragukan atau server lama tanpa
 * `penggantian.jadwal_ids`: hasilnya perilaku lama (seluruh blok hanya baca), tidak pernah membuka tulis untuk jam
 * yang tidak pasti sah. Meragukan: id tidak ada, kosong, ganda, di luar `jadwal_ids` blok, `jam[]` tidak ada atau tidak
 * sama dengan `jadwal_ids`, atau `jam[].penggantian` bertentangan dengan tingkat blok.
 * Tanpa penggantian DIGANTIKAN semua jam sah dan tidak ada yang berubah.
 */
export const jamSahBlok = (blok) => {
  const ids = Array.isArray(blok?.jadwal_ids) ? blok.jadwal_ids : [];
  if (blok?.penggantian?.peran !== 'DIGANTIKAN') {
    return { sah: ids, digantikan: [], seluruhDigantikan: false, sebagian: false, pasti: true };
  }
  const lama = { sah: [], digantikan: ids, seluruhDigantikan: true, sebagian: false, pasti: false };
  const ganti = blok.penggantian.jadwal_ids;
  if (!daftarId(ids) || !daftarId(ganti) || !ganti.every((id) => ids.includes(id))) return lama;
  const sah = ids.filter((id) => !ganti.includes(id));
  if (sah.length === 0) return { sah, digantikan: ids, seluruhDigantikan: true, sebagian: false, pasti: true };
  const jam = blok.jam;
  if (!Array.isArray(jam) || jam.length !== ids.length || !jam.every((j) => j && adalahId(j.jadwal_id))) return lama;
  if (!jam.every((j) => ids.includes(j.jadwal_id)) || new Set(jam.map((j) => j.jadwal_id)).size !== ids.length) return lama;
  // Jam di luar `ganti` tidak boleh membawa `penggantian` apa pun isinya; jam di dalamnya hanya boleh bertanda DIGANTIKAN.
  const bertentangan = jam.some((j) => (j.penggantian && !ganti.includes(j.jadwal_id))
    || (j.penggantian?.peran && j.penggantian.peran !== 'DIGANTIKAN'));
  if (bertentangan) return lama;
  return { sah, digantikan: ganti, seluruhDigantikan: false, sebagian: true, pasti: true };
};

/**
 * Blok yang dipakai layar isi dan aksi dasbor untuk guru asal pada blok sebagian: hanya jam sah (`id` = jam sah pertama,
 * `jadwal_ids` dan `jam[]` hanya jam sah, tanda terisi dihitung ulang, tanpa `penggantian`). `gantiSebagian` membawa
 * keterangan jam yang digantikan. Selain kasus sebagian blok dikembalikan apa adanya.
 */
export const blokJamSah = (blok) => {
  const t = jamSahBlok(blok);
  if (!t.sebagian) return blok;
  // Urutan mengikuti `t.sah` (urutan `jadwal_ids`), bukan urutan `jam[]` dari server.
  const jam = t.sah.map((id) => blok.jam.find((j) => j.jadwal_id === id))
    .map((j) => ({ ...j, jam_ke: j.jam_ke ?? blok.jadwal_ids.indexOf(j.jadwal_id) + 1 }));
  const sempit = { ...blok };
  delete sempit.penggantian;
  return {
    ...sempit,
    id: t.sah[0],
    jadwal_ids: t.sah,
    jam,
    absensi_sudah_diisi: jam.some((j) => j.absensi_sudah_diisi),
    jurnal_sudah_diisi: jam.some((j) => j.jurnal_id),
    jurnal_id: jam.find((j) => j.jurnal_id)?.jurnal_id ?? null,
    gantiSebagian: {
      penggantian: gantiBlok(blok), jadwalIds: blok.jadwal_ids, sah: t.sah, digantikan: t.digantikan,
      // Nomor jam menurut server (`jam_ke`), searah dengan `sah`; tidak bergantung pada posisi dalam larik.
      keSah: jam.map((j) => j.jam_ke),
    },
  };
};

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

/**
 * Keterangan layar isian pada blok sebagian: jam digantikan hanya dapat dilihat, jam sah diisi seperti biasa. `jam` (jam sah
 * pada blok yang dipersempit, bila diberikan): tanpa jam sah yang masih dapat diisi kalimat terakhir tidak menjanjikan
 * pengisian; bila hanya satu bagian yang tersisa, hanya bagian itu yang disebut.
 */
export const teksGantiSebagian = (info, jam = null) => {
  const ke = (j, i) => j.jam_ke ?? info.keSah?.[i] ?? info.jadwalIds.indexOf(j.jadwal_id) + 1;
  const nomor = info.sah.map((id, i) => info.keSah?.[i] ?? info.jadwalIds.indexOf(id) + 1).join(', ');
  const awal = `${akhiriTitik(`Digantikan ${sebutan(info.penggantian, info.jadwalIds)}`)} Jam yang digantikan hanya dapat dilihat.`;
  if (!Array.isArray(jam)) return `${awal} Absensi dan jurnal diisi untuk jam ke ${nomor}.`;
  const sisa = (perlu) => jam.flatMap((j, i) => (perlu(j) ? [ke(j, i)] : [])).join(', ');
  const absensi = sisa((j) => !j.absensi_sudah_diisi && (j.bisa_diisi_absensi ?? j.bisa_diisi));
  const jurnal = sisa((j) => !j.jurnal_id && (j.bisa_diisi_jurnal ?? j.bisa_diisi));
  if (absensi && jurnal) {
    return absensi === jurnal
      ? `${awal} Absensi dan jurnal diisi untuk jam ke ${absensi}.`
      : `${awal} Absensi diisi untuk jam ke ${absensi}; jurnal diisi untuk jam ke ${jurnal}.`;
  }
  if (absensi) return `${awal} Absensi diisi untuk jam ke ${absensi}.`;
  if (jurnal) return `${awal} Jurnal diisi untuk jam ke ${jurnal}.`;
  return `${awal} Semua jam yang dapat diisi sudah terisi.`;
};

/** Alasan hanya baca; '' = boleh menulis. */
export const alasanDigantikan = (p, jadwalIds) => (digantikan(p) ? teksGanti(p, jadwalIds) : '');
