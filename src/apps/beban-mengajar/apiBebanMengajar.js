// SATU-SATUNYA tempat pengetahuan tentang API Beban Mengajar: alamat, nama parameter, bentuk jawaban, dan galatnya.
// Kontrak: spek BEBAN-MENGAJAR backend (ditetapkan 23 Des 2026); rutenya belum ada di `dev`.
// Jawaban satu kali tanpa halaman. Angka berasal dari server; web tidak menjumlah ulang, memeringkat, atau menilai.
// Nama guru hanya di memori, tidak ditulis ke penyimpanan peramban. Tidak pernah mengirim `sekolah_id`.

import { adalahEndpointBelumAda, teksServerAman } from '../../utils/hasilTidakPasti.js';
import {
  PESAN_BENTUK_ASING, PESAN_JARINGAN, PESAN_SESI_BERAKHIR, PESAN_SIBUK,
} from '../agenda-akademik/apiLaporanKalender.js';
import { labelSemester, susunPilihanSemester } from '../agenda-akademik/aturanLaporanKalender.js';

/** Tidak dikirim = server memakai semester aktif. */
export const PARAM_SEMESTER = 'semester_id';

export const PERAN_BEBAN = Object.freeze({
  'admin-sekolah': Object.freeze({
    jalur: '/api/v1/admin-sekolah/beban-mengajar',
    semester: '/api/v1/admin-sekolah/semester-ajaran',
  }),
  'waka-kurikulum': Object.freeze({
    jalur: '/api/v1/waka-kurikulum/beban-mengajar',
    semester: '/api/v1/waka-kurikulum/referensi/semester',
  }),
});

export const OPSI_KUERI_BEBAN = Object.freeze({
  retry: false,
  staleTime: 60_000,
  // Nama guru tidak lama tinggal di memori sesudah layar ditinggalkan.
  gcTime: 60_000,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  networkMode: 'always',
});

const AKAR = 'beban-mengajar';
export const kunciBeban = (userId, peran, semesterId) => [AKAR, userId, peran, 'data', semesterId ?? null];
export const kunciSemesterBeban = (userId, peran) => [AKAR, userId, peran, 'semester'];

export const PENJELASAN_JP = 'JP dihitung dari jadwal pelajaran semester ini (pola mingguan): satu slot pelajaran pada hari '
  + 'aktif yang bukan libur dihitung 1 JP. Angkanya sama setiap minggu dan tidak berkurang karena libur di agenda.';
export const PESAN_BELUM_ADA = 'Beban mengajar belum tersedia di server yang sedang dipakai.';
export const PESAN_TANPA_AKSES = 'Akun ini tidak punya akses ke beban mengajar.';
export const PESAN_SEMESTER_TIDAK_DITEMUKAN = 'Semester yang dipilih tidak ditemukan. Pilih semester lain.';
export const PESAN_GAGAL = 'Beban mengajar sementara tidak tersedia. Coba lagi.';

const info = (jenis, pesan, lain = {}) => ({
  jenis, pesan, bisaCobaLagi: true, ...lain,
});

export function klasifikasiGalatBeban(err) {
  const status = err?.response?.status ?? null;
  const data = err?.response?.data;
  const dariServer = teksServerAman(data?.msg) ?? teksServerAman(data?.message);
  if (status === null) return info('jaringan', PESAN_JARINGAN);
  if (status === 401) return info('sesi_berakhir', PESAN_SESI_BERAKHIR, { bisaCobaLagi: false });
  if (status === 403) return info('akses_ditolak', PESAN_TANPA_AKSES, { bisaCobaLagi: false, tanpaAkses: true });
  // 404 tanpa `kode` dan pesan = rutenya belum ada; 404 berisi = semester yang diminta tidak ada.
  if (adalahEndpointBelumAda(err)) return info('belum_tersedia', PESAN_BELUM_ADA, { bisaCobaLagi: false });
  if (status === 404) return info('tidak_ditemukan', PESAN_SEMESTER_TIDAK_DITEMUKAN);
  if (status === 429 || status === 503) return info('sibuk', dariServer ?? PESAN_SIBUK);
  if (status >= 500) return info('gagal', PESAN_GAGAL);
  return info('ditolak', dariServer ?? PESAN_GAGAL);
}

const bungkus = (isi) => Object.assign(new Error(isi.pesan), { info: isi });

const adalahObjek = (n) => n !== null && typeof n === 'object' && !Array.isArray(n);
const angka = (n) => (typeof n === 'number' && Number.isFinite(n) ? n : null);
const teks = (n) => (typeof n === 'string' && n.trim() ? n.trim() : '-');
const daftarObjek = (n) => (Array.isArray(n) ? n.filter(adalahObjek) : []);

// Cadangan bila server mengirim `jenis` tanpa `label`.
const LABEL_TUGAS = Object.freeze({
  wali_kelas: 'Wali kelas',
  pembina_ekskul: 'Pembina ekskul',
  guru_piket: 'Guru piket',
  kepala_jurusan: 'Kepala jurusan',
  waka_kurikulum: 'Waka kurikulum',
});

/**
 * Satu pasangan kelas dan mapel. Id opsional: kunci daftar tidak bergantung padanya; `offeringId` dan `kelasId` null = tidak
 * diketahui (dipakai dialog atur di portal Waka, yang lalu tidak menawarkan tombolnya).
 */
const pasangan = (b, i) => ({
  kunci: `${i}-${b.offering_id ?? ''}`,
  mapel: teks(b.mapel?.nama),
  kelas: teks(b.kelas?.nama),
  offeringId: b.offering_id ?? null,
  kelasId: b.kelas?.id ?? null,
});

const susunGuru = (g, i) => ({
  // `guru_id` = id pegawai.
  id: g.guru_id ?? `baris-${i}`,
  nama: teks(g.nama),
  jp: angka(g.jp_per_minggu),
  rincian: daftarObjek(g.rincian).map((r, j) => ({ ...pasangan(r, j), jp: angka(r.jp) })),
  tugas: daftarObjek(g.tugas_tambahan)
    .map((t, j) => ({ kunci: `${j}-${t.jenis}`, label: teks(t.label) !== '-' ? teks(t.label) : LABEL_TUGAS[t.jenis] }))
    .filter((t) => t.label),
});

/**
 * Jawaban server menjadi bentuk layar; null bila bentuknya tidak dikenali. Urutan guru, rincian, dan yang belum beres
 * mengikuti server. `semester` null = sekolah belum punya semester aktif (jawaban 200 berisi larik kosong).
 */
export function normalisasiBeban(badan) {
  const ringkasan = badan?.ringkasan;
  const beres = badan?.belum_beres;
  const semester = badan?.meta?.semester;
  if (!adalahObjek(ringkasan) || !Array.isArray(badan.data) || !(semester === null || adalahObjek(semester))
    || !Array.isArray(beres?.tanpa_pengampu) || !Array.isArray(beres.tanpa_jadwal)) return null;
  return {
    semester: semester && { id: semester.id ?? null, label: labelSemester(semester), tidakAktif: semester.is_aktif === false },
    ringkasan: {
      jumlahGuru: angka(ringkasan.jumlah_guru),
      totalJp: angka(ringkasan.total_jp),
      guruTanpaJam: angka(ringkasan.guru_tanpa_jam),
      tanpaPengampu: angka(ringkasan.tanpa_pengampu),
      tanpaJadwal: angka(ringkasan.tanpa_jadwal),
    },
    guru: daftarObjek(badan.data).map(susunGuru),
    tanpaPengampu: daftarObjek(beres.tanpa_pengampu).map(pasangan),
    tanpaJadwal: daftarObjek(beres.tanpa_jadwal).map((b, i) => ({
      ...pasangan(b, i), guru: teks(b.guru?.nama), guruId: b.guru?.guru_id ?? null,
    })),
  };
}

/** `klien` adalah axiosInstance (di uji: tiruan). */
export async function ambilBeban(klien, peran, semesterId, signal) {
  let badan;
  try {
    ({ data: badan } = await klien.get(PERAN_BEBAN[peran].jalur, {
      params: semesterId ? { [PARAM_SEMESTER]: semesterId } : {}, signal,
    }));
  } catch (err) {
    throw bungkus(klasifikasiGalatBeban(err));
  }
  const hasil = normalisasiBeban(badan);
  if (!hasil) throw bungkus(info('bentuk_asing', PESAN_BENTUK_ASING));
  return hasil;
}

/** Daftar pemilih semester dari rute yang sudah ada: `{ id, label, aktif }`. */
export async function ambilSemesterBeban(klien, peran, signal) {
  const { data: badan } = await klien.get(PERAN_BEBAN[peran].semester, { signal });
  if (!Array.isArray(badan?.data)) throw bungkus(info('bentuk_asing', PESAN_BENTUK_ASING));
  return susunPilihanSemester(badan.data);
}
