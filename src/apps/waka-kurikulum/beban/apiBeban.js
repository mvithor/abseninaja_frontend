// Pengetahuan API untuk dialog Atur pengampu dan Atur jadwal: rute admin sekolah yang boleh dipakai Waka (penanda
// `waka-akses-v1`). `semesterSusun`: '' = semester aktif, selain itu id semester berikutnya (`waka-semester-v1`).
import { PARAM_SEMESTER, JALUR_SEMESTER } from '../akses/semesterSusun.js';
import { teksServerAman, klasifikasiHasilTidakPasti } from '../../../utils/hasilTidakPasti.js';

const AKAR = '/api/v1/admin-sekolah';
const AKAR_KUNCI = 'beban-mengajar';

export const kunciSemesterWaka = (userId, peran = 'waka-kurikulum') => [AKAR_KUNCI, userId, peran, 'semester-mentah'];
/** Data pendukung satu dialog; dibuang saat dialog ditutup (gcTime 0) supaya tidak pernah memakai keterisian lama. */
export const kunciDialog = (userId, ...bagian) => [AKAR_KUNCI, userId, 'waka-kurikulum', 'dialog', ...bagian];
export const OPSI_KUERI_DIALOG = Object.freeze({
  retry: false, staleTime: 0, gcTime: 0, refetchOnWindowFocus: false, refetchOnReconnect: false, networkMode: 'always',
});

const semester = (id, params = {}) => (id ? { ...params, [PARAM_SEMESTER]: id } : params);
const larik = (badan) => (Array.isArray(badan?.data) ? badan.data : []);
const ambil = async (klien, jalur, params, signal) => {
  const { data } = await klien.get(jalur, { params, signal });
  if (!Array.isArray(data?.data)) throw new Error('Bentuk jawaban server tidak dikenali.');
  return larik(data);
};

export const ambilSemesterMentah = (klien, signal, jalur = JALUR_SEMESTER) => ambil(klien, jalur, {}, signal);

export const ambilGuruAktif = (klien, signal) => ambil(klien, `${AKAR}/dropdown/guru`, {}, signal);

/**
 * Bahan kisi dan jam bukan pelajaran yang ikut disimpan. Enam bacaan tetap, ditambah satu per hari yang belum punya jadwal
 * di kelas ini (paling banyak tujuh), sama seperti form Jadwal Pelajaran; tidak naik mengikuti banyaknya jadwal.
 */
export async function ambilBahanKisi(klien, { semesterSusun, kelasId, guruId }, signal) {
  const jadwal = `${AKAR}/jadwal-mapel`;
  const tersedia = ambil(klien, `${AKAR}/dropdown/hari/tersedia`, semester(semesterSusun, { kelas_id: kelasId }), signal);
  const terpakai = tersedia.then((daftar) => Promise.all(daftar.map(async (h) => {
    const baris = await ambil(
      klien, `${jadwal}/terpakai`, semester(semesterSusun, { kelas_id: kelasId, hari_id: h.id, includeAll: true }), signal,
    );
    return [String(h.id), new Set(baris.filter((w) => w?.terpakai === true).map((w) => String(w.id)))];
  })));
  const [pengampu, waktu, hari, kelas, guru, hariTersedia, perHari] = await Promise.all([
    ambil(klien, `${AKAR}/dropdown/guru-mapel`, semester(semesterSusun), signal),
    ambil(klien, `${AKAR}/dropdown/waktu`, {}, signal),
    ambil(klien, `${AKAR}/dropdown/hari`, {}, signal),
    ambil(klien, jadwal, semester(semesterSusun, { kelas_id: kelasId, limit: 'all' }), signal),
    ambil(klien, jadwal, semester(semesterSusun, { guru_id: guruId, limit: 'all' }), signal),
    tersedia,
    terpakai,
  ]);
  return {
    pengampu, waktu, hari, kelas, guru, tersedia: hariTersedia, terpakai: new Map(perHari),
  };
}

const konfig = (semesterSusun) => (semesterSusun ? { params: { [PARAM_SEMESTER]: semesterSusun } } : undefined);

export const simpanPengampu = (klien, { pegawaiId, offeringId, semesterSusun }) => (
  klien.post(`${AKAR}/guru-mapel`, { pegawai_id: pegawaiId, offering_id: offeringId }, konfig(semesterSusun))
);
export const simpanJadwal = (klien, { kiriman, semesterSusun }) => (
  klien.post(`${AKAR}/jadwal-mapel`, kiriman, konfig(semesterSusun))
);

export const PESAN_BELUM_PASTI = 'Hasil penyimpanan belum pasti. Muat ulang halaman dan periksa sebelum menyimpan lagi.';
export const PESAN_GAGAL_SIMPAN = 'Belum tersimpan. Coba lagi.';

/** Pesan galat tulisan: alasan dari server apa adanya (bentrok, guru nonaktif, dan lainnya). */
export function pesanGalatTulis(galat) {
  if (klasifikasiHasilTidakPasti(galat).hasilTidakPasti) return PESAN_BELUM_PASTI;
  const badan = galat?.response?.data ?? {};
  const rinci = [badan.detail, badan.errors].filter(Array.isArray).flat();
  const teks = [badan.msg, ...rinci].map((t) => teksServerAman(t)).filter(Boolean);
  // Tiap potongan jadi satu kalimat.
  const kalimat = [...new Set(teks)].map((t) => (/[.!?]$/.test(t) ? t : `${t}.`));
  return kalimat.length ? kalimat.join(' ') : PESAN_GAGAL_SIMPAN;
}
