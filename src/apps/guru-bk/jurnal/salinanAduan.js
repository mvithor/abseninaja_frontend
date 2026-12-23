// Peringatan sebelum menyimpan catatan dari pengaduan anonim: kalimat pelapor yang tersalin bisa mengarah ke
// identitasnya, sedangkan catatan jurnal dibaca BK lain. Dibandingkan di peramban saja; tidak disimpan dan tidak dicatat.

const BATAS_KATA = 6;

const rapi = (teks) => String(teks ?? '')
  .toLowerCase()
  .replace(/[^\p{L}\p{N} ]+/gu, ' ')
  .replace(/\s+/g, ' ')
  .trim();

const memuatRentetan = (sumber, isian) => {
  const kata = rapi(sumber).split(' ');
  const tujuan = ` ${rapi(isian)} `;
  return kata.some((_, i) => i + BATAS_KATA <= kata.length && tujuan.includes(` ${kata.slice(i, i + BATAS_KATA).join(' ')} `));
};

/**
 * Nama isian kiriman yang memuat 6 kata berurutan yang sama dengan teks pelapor (laporan awal atau pesan lanjutannya).
 * Huruf besar, tanda baca, dan spasi ganda diabaikan.
 */
export const isianMenyalinAduan = (pengaduan, kiriman) => {
  const sumber = [pengaduan?.isi, ...(pengaduan?.percakapan || []).filter((m) => m.dari !== 'bk').map((m) => m.isi)];
  const isian = {
    judul: kiriman?.judul,
    uraian: kiriman?.uraian,
    tindakan: kiriman?.tindakan,
    hasil: kiriman?.hasil,
    rencana: kiriman?.tindak_lanjut?.rencana,
  };
  return Object.keys(isian).filter((kunci) => sumber.some((s) => memuatRentetan(s, isian[kunci])));
};
