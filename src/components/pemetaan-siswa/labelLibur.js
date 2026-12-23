/**
 * Keterangan libur hari ini dari GET /guru-bk/konteks (`hari_ini`: { tanggal, libur, keterangan } atau null; server lama
 * tidak mengirimnya). Null bila bukan libur atau tanggalnya bukan hari ini di sekolah (konteks basi).
 */
export const labelLibur = (konteks, hariIni) => {
  const h = konteks?.hari_ini;
  if (h?.libur !== true || h.tanggal !== hariIni) return null;
  return h.keterangan ? `Hari libur: ${h.keterangan}` : 'Hari libur';
};
