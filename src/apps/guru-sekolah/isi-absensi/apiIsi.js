// Rute web isi absensi dan jurnal (operasional.MD backend bagian 71). Web tidak mengirim `x-client-features`; server
// sendiri yang menetapkannya. Hanya membaca dan mengirim isian pertama: koreksi dilakukan di ponsel. `konfig` membawa
// `sesiMasihSama`, diperiksa interceptor tepat sebelum token ditempel.
const ABSENSI = '/api/v1/guru/absensi-mapel';
const JURNAL = '/api/v1/guru/jurnal-harian';
const badan = (janji) => janji.then((r) => r.data);

export const buatApiIsi = (klien) => ({
  status: () => badan(klien.get(`${ABSENSI}/status-kehadiran`)).then((d) => d?.data ?? []),
  roster: (jadwal_pelajaran_id, tanggal, konfig) => badan(klien.get(`${ABSENSI}/roster`, { ...konfig, params: { jadwal_pelajaran_id, tanggal } })),
  idList: (jadwal_pelajaran_id, tanggal, konfig) => badan(klien.get(`${ABSENSI}/id-list`, { ...konfig, params: { jadwal_pelajaran_id, tanggal } })),
  submit: (isi, konfig) => badan(klien.post(`${ABSENSI}/submit`, isi, konfig)),
  pilihan: (params, konfig) => badan(klien.get(`${JURNAL}/pilihan`, { ...konfig, params })),
  jurnal: (id) => badan(klien.get(`${JURNAL}/${encodeURIComponent(id)}`)).then((d) => d?.data ?? null),
  kirimJurnal: (isi, konfig) => badan(klien.post(`${JURNAL}/submit`, isi, konfig)),
});
