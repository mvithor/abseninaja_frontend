// Jam bukan pelajaran (upacara, istirahat, dan lain-lain) yang ikut disimpan bersama jadwal satu hari. Dipakai form Jadwal
// Pelajaran dan dialog Atur jadwal di Beban Mengajar. Murni, tanpa impor.

/**
 * `hari` = `{ id }` (kosong = tidak ada baris); `waktu` = isi `dropdown/waktu` (semua hari); `terpakai` = id waktu yang sudah
 * ada di jadwal hari itu; `dipilih` = id waktu yang sudah diisi sendiri. Hasil urut jam mulai, siap digabung ke `jadwal`.
 */
export function susunNonKbmHari({ hari, waktu, terpakai, dipilih = [] }) {
  if (!hari) return [];
  const lewati = new Set([...(terpakai ?? []), ...dipilih.filter(Boolean)].map(String));
  return (waktu ?? [])
    .filter((w) => String(w.hari_id ?? '') === String(hari.id) && w.kategori_waktu !== 'KBM' && !lewati.has(String(w.id)))
    .sort((a, b) => String(a.jam_mulai).localeCompare(String(b.jam_mulai)))
    .map((w) => ({
      hari_id: hari.id, waktu_id: w.id, offering_id: null, guru_id: null,
    }));
}
