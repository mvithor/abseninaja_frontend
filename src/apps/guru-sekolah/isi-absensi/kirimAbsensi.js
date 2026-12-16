// Urutan permintaan isian pertama, untuk absensi dan jurnal. Jumlahnya mengikuti jumlah jam dalam satu blok, tidak pernah
// jumlah murid. Hanya jam yang diperlihatkan kepada guru yang boleh tertulis.

export const muatDaftarJam = ({ api, jamIds, tanggal, konfig }) => Promise.all(jamIds.map((id) => api.idList(id, tanggal, konfig)));

export const blokSama = (a, b) => {
  const sidik = (ids) => (ids ?? []).map(String).sort().join('|');
  return sidik(a) === sidik(b);
};

/**
 * `kirimBlok` (server menerima `jadwal_ids`): satu POST untuk blok, ditolak server tanpa menulis bila susunan jam berubah.
 * Server lama: satu POST per jam yang diperlihatkan, karena kiriman blok di sana menulis susunan jam yang berlaku saat
 * itu. `ditolak` = jam bukan KBM; galat membawa `tersimpan` (jam yang sudah diterima).
 */
export async function kirimIsian({ kirim, jadwalId, jamIds, kirimBlok, isi }) {
  if (kirimBlok) {
    const jawaban = await kirim({ ...isi, jadwal_pelajaran_id: jadwalId, apply_block: true, jadwal_ids: jamIds });
    const tertulis = jawaban?.applied_to ?? jawaban?.data?.map((b) => b.jadwal_pelajaran_id) ?? jamIds;
    return { tersimpan: tertulis.map(String), jawaban: [jawaban] };
  }
  const tersimpan = [];
  const jawaban = [];
  let ditolak = null;
  for (const id of jamIds) {
    try {
      // Berurutan dengan sengaja: galat satu jam menghentikan sisanya, dan server mengunci per jam.
      jawaban.push(await kirim({ ...isi, jadwal_pelajaran_id: id, apply_block: false }));
      tersimpan.push(String(id));
    } catch (galat) {
      if (galat?.response?.data?.kode !== 'JAM_BUKAN_KBM') throw Object.assign(galat, { tersimpan });
      ditolak = galat;
    }
  }
  if (ditolak && tersimpan.length === 0) throw ditolak;
  return { tersimpan, jawaban };
}
