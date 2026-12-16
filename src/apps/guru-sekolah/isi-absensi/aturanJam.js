// Keadaan per jam satu blok. Server yang mengirim `jam[]` pada jadwal hari ini menentukan jam mana yang sudah berisi dan
// mana yang masih boleh diisi (operasional.MD 71). `terpisah`: server mengirim kelayakan absensi dan jurnal sendiri-sendiri,
// versi yang juga menerima `jadwal_ids` pada kiriman blok.

export const jamBlok = (blok) => (Array.isArray(blok?.jam) && blok.jam.length
  ? blok.jam.map((j, i) => ({
    id: j.jadwal_id, ke: j.jam_ke ?? i + 1, absensi: Boolean(j.absensi_sudah_diisi), jurnalId: j.jurnal_id ?? null,
    bisaAbsensi: Boolean(j.bisa_diisi_absensi ?? j.bisa_diisi), bisaJurnal: Boolean(j.bisa_diisi_jurnal ?? j.bisa_diisi),
    terpisah: j.bisa_diisi_absensi !== undefined,
  }))
  : null);

/** Kartu menulis "Lihat isian" untuk sesi ini, jadi layar hanya menampilkan. '' = boleh diubah. */
export const alasanBacaSaja = (blok) => {
  if (blok?.izin_guru) return 'Guru tercatat izin atau sakit pada sesi ini. Isian hanya dapat dilihat.';
  if (blok?.keadaan === 'tertutup') return 'Sesi ini sudah tertutup. Isian hanya dapat dilihat.';
  return '';
};

/** Jurnal yang sudah ada pada blok ini, termasuk yang baru dibuat di layar ini (`baru`: baris jawaban server). */
export function jurnalBlok(blok, baru = []) {
  const jam = jamBlok(blok);
  const ke = (id) => jam?.find((j) => j.id === id)?.ke ?? (blok.jadwal_ids ?? []).indexOf(id) + 1;
  const daftar = (jam ?? []).filter((j) => j.jurnalId).map((j) => ({ id: j.jurnalId, jam: j.id, ke: j.ke }));
  baru.forEach((b) => {
    if (b.id && !daftar.some((x) => x.id === b.id)) daftar.push({ id: b.id, jam: b.jadwal_pelajaran_id ?? null, ke: ke(b.jadwal_pelajaran_id) });
  });
  if (!daftar.length && blok.jurnal_id) daftar.push({ id: blok.jurnal_id, jam: null, ke: null });
  return daftar;
}
