// Rute web isi absensi dan jurnal (operasional.MD backend bagian 71). Web tidak mengirim `x-client-features`; server
// sendiri yang menetapkannya. `konfig` membawa `sesiMasihSama`, diperiksa interceptor tepat sebelum token ditempel.
const ABSENSI = '/api/v1/guru/absensi-mapel';
const JURNAL = '/api/v1/guru/jurnal-harian';
const badan = (janji) => janji.then((r) => r.data);

export const buatApiIsi = (klien) => ({
  status: (konfig) => badan(klien.get(`${ABSENSI}/status-kehadiran`, konfig)).then((d) => d?.data ?? []),
  roster: (jadwal_pelajaran_id, tanggal, konfig) => badan(klien.get(`${ABSENSI}/roster`, { ...konfig, params: { jadwal_pelajaran_id, tanggal } })),
  idList: (jadwal_pelajaran_id, tanggal, konfig) => badan(klien.get(`${ABSENSI}/id-list`, { ...konfig, params: { jadwal_pelajaran_id, tanggal } })),
  submit: (isi, konfig) => badan(klien.post(`${ABSENSI}/submit`, isi, konfig)),
  // `sebelumnya` opsional: server yang mendukung menolak 409 ABSENSI_BERBEDA tanpa menulis bila nilainya sudah berubah.
  update: (entries, sebelumnya, konfig) => badan(klien.put(`${ABSENSI}/update`, { entries, ...(sebelumnya?.length ? { sebelumnya } : {}) }, konfig)),
  pilihan: (params, konfig) => badan(klien.get(`${JURNAL}/pilihan`, { ...konfig, params })),
  riwayat: (saringan, cursor, konfig) => badan(klien.get(`${JURNAL}/history`, { ...konfig, params: { ...saringan, ...(cursor ? { cursor } : {}) } })),
  jurnal: (id, konfig) => badan(klien.get(`${JURNAL}/${encodeURIComponent(id)}`, konfig)).then((d) => d?.data ?? null),
  kirimJurnal: (isi, konfig) => badan(klien.post(`${JURNAL}/submit`, isi, konfig)),
  ubahJurnal: (id, isi, konfig) => badan(klien.put(`${JURNAL}/${encodeURIComponent(id)}`, isi, konfig)),
});
