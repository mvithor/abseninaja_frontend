// Rute web isi absensi dan jurnal (operasional.MD backend bagian 71). Web tidak mengirim `x-client-features`; server
// sendiri yang menetapkannya.
const ABSENSI = '/api/v1/guru/absensi-mapel';
const JURNAL = '/api/v1/guru/jurnal-harian';
const badan = (janji) => janji.then((r) => r.data);

export const buatApiIsi = (klien) => ({
  status: () => badan(klien.get(`${ABSENSI}/status-kehadiran`)).then((d) => d?.data ?? []),
  roster: (jadwal_pelajaran_id, tanggal) => badan(klien.get(`${ABSENSI}/roster`, { params: { jadwal_pelajaran_id, tanggal } })),
  idList: (jadwal_pelajaran_id, tanggal) => badan(klien.get(`${ABSENSI}/id-list`, { params: { jadwal_pelajaran_id, tanggal } })),
  submit: (isi) => badan(klien.post(`${ABSENSI}/submit`, isi)),
  // `sebelumnya` opsional: server yang mendukung menolak 409 ABSENSI_BERBEDA tanpa menulis bila nilainya sudah berubah.
  update: (entries, sebelumnya) => badan(klien.put(`${ABSENSI}/update`, { entries, ...(sebelumnya?.length ? { sebelumnya } : {}) })),
  pilihan: (params) => badan(klien.get(`${JURNAL}/pilihan`, { params })),
  jurnal: (id) => badan(klien.get(`${JURNAL}/${encodeURIComponent(id)}`)).then((d) => d?.data ?? null),
  kirimJurnal: (isi) => badan(klien.post(`${JURNAL}/submit`, isi)),
  ubahJurnal: (id, isi) => badan(klien.put(`${JURNAL}/${encodeURIComponent(id)}`, isi)),
});
