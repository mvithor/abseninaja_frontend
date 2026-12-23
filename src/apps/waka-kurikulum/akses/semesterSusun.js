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
  [/^\/mata-pelajaran\/[^/]+\/offering\/[^/]+$/, ['put']],
  [/^\/dropdown\/(guru-mapel|mapel|offering|hari\/tersedia)$/, ['get']],
];

export function memakaiSemester(metode, alamat) {
  const jalur = String(alamat ?? '').split('?')[0];
  if (!jalur.startsWith(`${AKAR_API}/`)) return false;
  const sisa = jalur.slice(AKAR_API.length);
  const nama = String(metode ?? 'get').toLowerCase();
  return ATURAN.some(([pola, daftar]) => daftar.includes(nama) && pola.test(sisa));
}

/** Memasang parameter pada klien axios; mengembalikan pelepasnya. */
export function pasangSemester(klien, semesterId) {
  const nomor = klien.interceptors.request.use((config) => (
    memakaiSemester(config.method, config.url)
      ? { ...config, params: { ...config.params, [PARAM_SEMESTER]: semesterId } }
      : config
  ));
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
