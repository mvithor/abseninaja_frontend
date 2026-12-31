// Semester berikutnya yang disusun Waka (kontrak waka-akses-v1): `?semester_id=` pada rute yang disebut kontrak; tanpa
// parameter berarti semester aktif. SATU-SATUNYA tempat nama parameter dan daftar rutenya.
import { susunPilihanSemester } from '../../agenda-akademik/aturanLaporanKalender.js';

export const PARAM_SEMESTER = 'semester_id';
export const JALUR_SEMESTER = '/api/v1/waka-kurikulum/referensi/semester';
export const LAYAR_BERSEMESTER = Object.freeze(['jadwal-mapel', 'guru-mapel', 'mata-pelajaran']);

const AKAR_API = '/api/v1/admin-sekolah';
const ATURAN = [
  [/^\/jadwal-mapel(\/[^/]+)?$/, ['get', 'post', 'put', 'delete']],
  [/^\/guru-mapel$/, ['get', 'post']],
  [/^\/guru-mapel\/[^/]+$/, ['put']],
  [/^\/mata-pelajaran(\/[^/]+(\/detail)?)?$/, ['get', 'post', 'put']],
  [/^\/mata-pelajaran\/[^/]+\/offering\/[^/]+$/, ['put', 'delete']],
  [/^\/dropdown\/(guru-mapel|mapel|offering|hari\/tersedia)$/, ['get']],
];

export function memakaiSemester(metode, alamat) {
  const jalur = String(alamat ?? '').split('?')[0];
  if (!jalur.startsWith(`${AKAR_API}/`)) return false;
  const sisa = jalur.slice(AKAR_API.length);
  const nama = String(metode ?? 'get').toLowerCase();
  return ATURAN.some(([pola, daftar]) => daftar.includes(nama) && pola.test(sisa));
}

/**
 * Konfigurasi axios sebuah tulisan, ditetapkan oleh layar yang memulainya (bukan saat permintaan diproses).
 * `semesterSusun: ''` = semester aktif, tanpa parameter.
 */
export const konfigTulis = (semesterId) => (
  semesterId
    ? { semesterSusun: semesterId, params: { [PARAM_SEMESTER]: semesterId } }
    : { semesterSusun: '' }
);

/** Memasang parameter pada bacaan klien axios; mengembalikan pelepasnya. */
export function pasangSemester(klien, semesterId) {
  const nomor = klien.interceptors.request.use((config) => {
    if (!memakaiSemester(config.method, config.url)) return config;
    if (String(config.method ?? 'get').toLowerCase() === 'get') {
      return { ...config, params: { ...config.params, [PARAM_SEMESTER]: semesterId } };
    }
    // Tulisan tidak pernah diberi semester di sini. Yang tidak membawa `konfigTulis` ditolak, bukan masuk semester aktif.
    if (config.semesterSusun === undefined) throw new Error('Operasi tulis tanpa identitas semester.');
    return config;
  });
  return () => klien.interceptors.request.eject(nomor);
}

/** Semester yang bisa disusun: belum aktif dan mulai sesudah semester aktif. Bentuk `{ id, label, aktif }`. */
export function semesterBerikutnya(daftar) {
  const sah = (Array.isArray(daftar) ? daftar : []).filter((s) => s && typeof s.id === 'string' && s.id);
  const aktif = sah.find((s) => s.is_aktif === true);
  return susunPilihanSemester(sah.filter((s) => (
    s.is_aktif !== true && (!aktif?.tanggal_mulai || !s.tanggal_mulai || s.tanggal_mulai > aktif.tanggal_mulai)
  )));
}
