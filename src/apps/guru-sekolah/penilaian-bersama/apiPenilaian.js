// Rute web Tugas, Penilaian, dan Nilai guru (kontrak 24 Des 2026, `/api/v1/guru`) serta tiga rute LAD yang dipakai untuk
// menautkan penilaian ke TP. Klien HTTP disuntikkan supaya dapat diuji. `konfig` membawa `sesiMasihSama`, diperiksa
// interceptor tepat sebelum token ditempel. Tidak ada data murid di alamat selain id yang memang parameter rute.
import { catatTulis } from './segarBaca.js';

const GURU = '/api/v1/guru';
const TUGAS = `${GURU}/tugas-mapel`;
const PENILAIAN = `${GURU}/penilaian-langsung`;
const NILAI = `${GURU}/nilai`;
const LAD = '/api/v1/lad';

const badan = (janji) => janji.then((r) => r.data);
const isi = (janji) => badan(janji).then((d) => d?.data ?? null);
const e = encodeURIComponent;
// Tulisan membuat bacaan kelompoknya basi, sejak dikirim sampai dijawab; yang gagal juga (bisa saja sudah diterima).
const tulis = (kelompok, kirim) => {
  catatTulis(kelompok);
  return badan(kirim()).finally(() => catatTulis(kelompok));
};
const kelompokKolom = (data) => (data?.write_target === 'tugas_mapel' ? 'tugas' : 'sesi');

/** Alamat unggah lampiran; unggahannya dikirim lewat `kirimUnggah` (batas waktu 120 detik, ulang 503 sibuk). */
export const jalurLampiran = (tugasId) => `${TUGAS}/${e(tugasId)}/lampiran`;

export const buatApiPenilaian = (klien) => ({
  // Tugas
  listJadwal: (konfig) => badan(klien.get(`${TUGAS}/list-jadwal`, konfig)),
  daftarTugas: (params, konfig) => badan(klien.get(TUGAS, { ...konfig, params })),
  buatTugas: (data, konfig) => tulis('tugas', () => klien.post(TUGAS, data, konfig)),
  rincianTugas: (id, konfig) => isi(klien.get(`${TUGAS}/${e(id)}`, konfig)),
  prefillTugas: (id, konfig) => isi(klien.get(`${TUGAS}/${e(id)}/prefill`, konfig)),
  ubahTugas: (id, data, konfig) => tulis('tugas', () => klien.put(`${TUGAS}/${e(id)}`, data, konfig)),
  // `lampiran_ids`: semua lampiran yang tampil di layar; server menolak (409 LAMPIRAN_BERUBAH) bila berbeda.
  terbitkanTugas: (id, data, konfig) => tulis('tugas', () => klien.post(`${TUGAS}/${e(id)}/publish`, data, konfig)),
  arsipkanTugas: (id, konfig) => tulis('tugas', () => klien.post(`${TUGAS}/${e(id)}/arsip`, {}, konfig)),
  hapusTugas: (id, konfig) => tulis('tugas', () => klien.delete(`${TUGAS}/${e(id)}`, konfig)),
  hapusLampiran: (id, lampiranId, konfig) => badan(klien.delete(`${jalurLampiran(id)}/${e(lampiranId)}`, konfig)),
  muridOffering: (offeringId, konfig) => badan(klien.get(`${TUGAS}/offerings/${e(offeringId)}/siswa`, konfig)),

  // Penilaian
  semesterAktif: (konfig) => isi(klien.get(`${PENILAIAN}/semester-aktif`, konfig)),
  offeringPenilaian: (konfig) => badan(klien.get(`${PENILAIAN}/offering`, konfig)),
  mapelPenilaian: (konfig) => badan(klien.get(`${PENILAIAN}/mapel-options`, konfig)),
  tugasSiapDinilai: (params, konfig) => badan(klien.get(`${PENILAIAN}/list-tugas-siap-dinilai`, { ...konfig, params })),
  rosterPengumpulan: (tugasId, konfig) => badan(klien.get(`${PENILAIAN}/roster-pengumpulan`, { ...konfig, params: { tugas_id: tugasId } })),
  simpanNilaiTugas: (data, konfig) => tulis('tugas', () => klien.post(`${PENILAIAN}/nilai-pengumpulan`, data, konfig)),
  daftarPenilaian: (params, konfig) => badan(klien.get(`${PENILAIAN}/list`, { ...konfig, params })),
  buatPenilaian: (data, konfig) => tulis('sesi', () => klien.post(PENILAIAN, data, konfig)),
  rosterPenilaian: (penilaianId, konfig) => badan(klien.get(`${PENILAIAN}/roster`, { ...konfig, params: { penilaian_id: penilaianId } })),
  simpanNilaiPenilaian: (data, konfig) => tulis('sesi', () => klien.post(`${PENILAIAN}/nilai`, data, konfig)),
  ubahPenilaian: (id, data, konfig) => tulis('sesi', () => klien.put(`${PENILAIAN}/${e(id)}`, data, konfig)),
  hapusPenilaian: (id, konfig) => tulis('sesi', () => klien.delete(`${PENILAIAN}/${e(id)}`, konfig)),
  // Awas: `:id` di sini id TUGAS, bukan id sesi (kontrak bagian 2).
  rincianTugasPenilaian: (tugasId, konfig) => badan(klien.get(`${PENILAIAN}/${e(tugasId)}`, konfig)),

  // Nilai
  offeringNilai: (konfig) => badan(klien.get(`${NILAI}/offering-options`, konfig)),
  rosterNilai: (params, konfig) => badan(klien.get(`${NILAI}/roster`, { ...konfig, params })),
  simpanKolomNilai: (data, konfig) => tulis(kelompokKolom(data), () => klien.post(`${NILAI}/submit`, data, konfig)),

  // LAD
  pilihanTp: (offeringId, konfig) => badan(klien.get(`${LAD}/aplikasi/pilihan-tp`, { ...konfig, params: { offering_id: offeringId } })),
  nilaiAplikasi: (kelasMapelId, konfig) => badan(klien.get(`${LAD}/kelas/${e(kelasMapelId)}/nilai-aplikasi`, konfig)),
  // Tautan TP mengubah batas yang berlaku pada tugas maupun sesi: kedua bacaan dibuat basi.
  tautkanTp: (kelasMapelId, data, konfig) => tulis('tugas', () => {
    catatTulis('sesi');
    return klien.put(`${LAD}/kelas/${e(kelasMapelId)}/nilai-aplikasi/tautan`, data, konfig);
  }).finally(() => catatTulis('sesi')),
});
