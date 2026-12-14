// Angka ringkasan rekap pegawai. Null bukan nol: bidang yang tidak dikirim server tetap null.
export const angkaRekap = (ringkasan, kunci) => (Number.isFinite(ringkasan?.[kunci]) ? ringkasan[kunci] : null);
export const susunHadirPegawai = (ringkasan) => {
  const hadir = angkaRekap(ringkasan, 'HADIR');
  const terlambat = angkaRekap(ringkasan, 'TERLAMBAT');
  const total = angkaRekap(ringkasan, 'total');
  const semua = hadir === null && terlambat === null ? null : (hadir ?? 0) + (terlambat ?? 0);
  return { hadir: semua, terlambat, total, persen: semua !== null && total > 0 ? Math.round((semua / total) * 1000) / 10 : null };
};
