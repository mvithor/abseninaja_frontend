// Batas ketuntasan di layar guru (kontrak KKTP-SATU). `kkm` adalah isian guru (tetap dipakai formulir sunting); tanda dan
// hitungan "di bawah KKTP" memakai `kkm_berlaku` dari server, yang sudah dalam skala nilai yang tampil.

/** `kkm_berlaku` `null` = tidak ada batas. Server lama tidak mengirim bidangnya: pakai `kkm`. */
export const batasBerlaku = (x) => (x?.kkm_berlaku === undefined ? x?.kkm ?? null : x.kkm_berlaku);

/**
 * "Batas 75 dari KKTP TP 1.1" bila batas yang berlaku berasal dari TP dan berbeda dari isian guru; selain itu kosong.
 * Penilaian yang tertaut beberapa TP memakai KKTP tertinggi, jadi TP itu yang disebut.
 */
export function asalBatas(x) {
  const batas = x?.kkm_berlaku;
  if (x?.kkm_sumber !== 'TP' || batas === null || batas === undefined) return '';
  if ((x.kkm ?? null) !== null && Number(x.kkm) === Number(batas)) return '';
  const tp = [...(x.kktp_tp ?? [])].sort((a, b) => b.kktp - a.kktp)[0];
  return `Batas ${batas} dari KKTP TP${tp?.kode ? ` ${tp.kode}` : ''}`;
}
