/* Helper untuk View Edit Jadwal Mapel: memetakan galat backend ke pesan untuk Alerts.
   Dipisah dari JadwalMapelEditForm.jsx agar berkas komponen hanya mengekspor komponen (Fast Refresh). */
export const buildUpdateErrorMessage = (err) => {
  const d = err?.response?.data || {};
  const msg = d.msg || "Terjadi kesalahan saat menyimpan perubahan.";
  let detail = Array.isArray(d.detail) ? d.detail.slice() : [];
  if (!detail.length && Array.isArray(d.errors)) detail = d.errors.slice();
  if (!detail.length && Array.isArray(d.conflicts)) {
    const toHHMM = (t) => {
      if (!t) return "-";
      const [h, m] = String(t).split(":");
      return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    };
    detail = d.conflicts.map((c) => {
      const jam = `${toHHMM(c.jam_mulai)}-${toHHMM(c.jam_selesai)}`;
      const kat = c.kategori || "-";
      return c.kelas
        ? `Konflik: ${jam} (${kat}) sudah terisi untuk ${c.kelas}.`
        : `Konflik: ${jam} (${kat}) adalah Non-KBM (global).`;
    });
  }
  return { msg, detail };
};
