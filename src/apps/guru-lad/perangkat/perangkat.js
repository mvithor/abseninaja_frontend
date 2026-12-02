// Gunakan perangkat ajar (KKTP) di LAD (operasional.MD 28.4, backend 2cf04f91). Tanpa React dan tanpa axios supaya
// aturannya teruji dengan `node --test` (lihat perangkat.test.js).

/**
 * Tombol hanya ada bila server menyatakan mampu (`ping.kemampuan`, bidang tidak ada sama dengan `[]`) dan kelasnya
 * kelas nyata dari Abseninaja.
 */
export const perangkatTersedia = (kelas, kemampuan) => Boolean(
  Array.isArray(kemampuan) && kemampuan.includes('perangkat_ajar') && kelas?.sumber === 'ABSENIN' && kelas.jenis === 'NYATA',
);
