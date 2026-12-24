// Terjemahan pilihan guru "penilaian ini dipakai untuk apa?" ke `peran` dan `tp` kontrak tautan (kontrak rute web bagian 8).
// Tanpa impor: dipakai panel LAD dan boleh dipakai pemilih tautan di formulir Tugas, dan diuji dengan `node --test`.

export const PILIHAN = Object.freeze({
  LATIHAN: 'LATIHAN', SATU: 'SATU', BANYAK: 'BANYAK', SAS: 'SAS', NANTI: 'NANTI',
});
/** Menilai dua TP atau lebih: guru mengetik per TP (bawaan), atau angka yang sama masuk ke semuanya. */
export const CARA = Object.freeze({ SENDIRI: 'SENDIRI', GABUNG: 'GABUNG' });
export const MAKS_TP = 10;

/** Isian dialog dari tautan yang sudah ada. Belum ditautkan: tidak ada pilihan yang dipilihkan. */
export function isianDariTautan(tautan) {
  const tpId = (tautan?.tp ?? []).map((t) => t.tp_id);
  const hasil = { pilihan: '', tpId, cara: CARA.SENDIRI };
  if (tautan?.peran === 'FORMATIF') return { ...hasil, pilihan: PILIHAN.LATIHAN };
  if (tautan?.peran === 'SAS') return { ...hasil, pilihan: PILIHAN.SAS };
  if (tautan?.peran === 'TIDAK_DIHITUNG') return { ...hasil, pilihan: PILIHAN.BANYAK };
  if (tautan?.peran === 'SUMATIF_TP') {
    return tpId.length === 1
      ? { ...hasil, pilihan: PILIHAN.SATU }
      : { ...hasil, pilihan: PILIHAN.BANYAK, cara: CARA.GABUNG };
  }
  return hasil;
}

/**
 * Butir `tautan[]` untuk PUT, dari isian dialog.
 * @returns {{butir: ?object, galat: ?string}} `butir` null tanpa galat: tidak ada yang ditautkan (Nanti saja).
 *
 * `lama` (tautan yang sudah ada) dipakai supaya yang tidak bisa diatur di layar ini tidak hilang: proyek pada latihan, dan
 * bobot TP yang tetap dipilih.
 */
export function butirTautan({
  asal, asalRef, pilihan, tpId = [], cara = CARA.SENDIRI, lama = null,
}) {
  const gagal = (galat) => ({ butir: null, galat });
  const dasar = { asal, asal_ref: asalRef };
  const bobot = new Map((lama?.tp ?? []).filter((t) => t.bobot !== null && t.bobot !== undefined).map((t) => [t.tp_id, t.bobot]));
  const sumatif = (daftar) => ({
    butir: {
      ...dasar,
      peran: 'SUMATIF_TP',
      tp: daftar.map((id) => (bobot.has(id) ? { tp_id: id, bobot: bobot.get(id) } : { tp_id: id })),
    },
    galat: null,
  });

  switch (pilihan) {
    case PILIHAN.NANTI:
      return { butir: null, galat: null };
    case PILIHAN.LATIHAN: {
      const proyekId = lama?.peran === 'FORMATIF' ? lama.proyek_id : null;
      return { butir: { ...dasar, peran: 'FORMATIF', ...(proyekId ? { proyek_id: proyekId } : {}) }, galat: null };
    }
    case PILIHAN.SAS:
      return { butir: { ...dasar, peran: 'SAS' }, galat: null };
    case PILIHAN.SATU:
      return tpId.length === 1 && tpId[0] ? sumatif(tpId) : gagal('Pilih satu TP.');
    case PILIHAN.BANYAK:
      if (cara === CARA.SENDIRI) return { butir: { ...dasar, peran: 'TIDAK_DIHITUNG' }, galat: null };
      if (tpId.length < 2) return gagal('Pilih dua TP atau lebih.');
      if (tpId.length > MAKS_TP) return gagal(`Paling banyak ${MAKS_TP} TP untuk satu penilaian.`);
      return sumatif(tpId);
    default:
      return gagal('Pilih dulu penilaian ini dipakai untuk apa.');
  }
}
