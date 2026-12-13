// SATU-SATUNYA tempat pemanggilan API agenda akademik dan libur nasional. Sesuaikan di sini bila kontrak backend
// berubah. `klien` adalah axiosInstance (di uji: tiruan). Kontrak: operasional.MD backend bagian 35 dan 57.

import {
  PESAN_LAYANAN_BELUM_TERSEDIA,
  adalahEndpointBelumAda,
  klasifikasiHasilTidakPasti,
  teksServerAman,
} from '../../utils/hasilTidakPasti.js';
import { tambahKonfirmasiLampau } from './aturanAgenda.js';
import { susunSasaran } from './aturanCakupan.js';

export const JALUR = Object.freeze({
  agendaAdmin: '/api/v1/admin-sekolah/agenda-akademik',
  kalenderAdmin: '/api/v1/admin-sekolah/kalender-akademik',
  liburNasional: '/api/v1/super-admin/libur-nasional',
  agendaGuru: '/api/v1/guru/agenda-akademik',
  // Daftar sasaran cakupan: tingkat (dengan urutan sekolah) dan kelas (dengan tingkat_id).
  tingkat: '/api/v1/admin-sekolah/identitas-sekolah/fase-tingkat',
  kelas: '/api/v1/admin-sekolah/wali-siswa/kelas',
});

// Kunci kueri memuat id akun agar data tidak terbaca sesi lain.
export const kunciAgendaAdmin = (userId, ...sisa) => ['agenda-akademik', userId, ...sisa];
export const kunciKalenderAdmin = (userId, ...sisa) => ['kalender-akademik', userId, ...sisa];
export const kunciLiburNasional = (userId, ...sisa) => ['libur-nasional', userId, ...sisa];
export const kunciAgendaGuru = (userId, ...sisa) => ['agenda-akademik-guru', userId, ...sisa];
export const kunciSasaranAgenda = (userId) => ['sasaran-agenda', userId];

export const PESAN_MUAT_GAGAL = 'Data belum dapat dimuat. Periksa koneksi lalu coba lagi.';
export const PESAN_BENTUK_ASING = 'Jawaban server tidak dikenali. Coba muat lagi.';
export const PESAN_TANPA_AKSES = 'Akun ini tidak punya akses ke data tersebut.';
export const PESAN_SIMPAN_GAGAL = 'Perubahan belum dapat disimpan. Periksa isian lalu coba lagi.';
export const PESAN_HASIL_TIDAK_PASTI = (
  'Koneksi terputus atau server tidak menjawab dengan pasti, jadi perubahan mungkin sudah tersimpan. '
  + 'Muat ulang data lalu periksa daftarnya.'
);

// Kode yang pesannya diganti agar menyebut langkah berikutnya.
const PESAN_KODE = Object.freeze({
  AGENDA_BERUBAH: 'Agenda ini sudah diubah dari tempat lain. Daftar dimuat ulang; buka lagi agendanya lalu ulangi.',
  AGENDA_TIDAK_DITEMUKAN: 'Agenda ini sudah tidak ada. Daftar dimuat ulang.',
  LIBUR_NASIONAL_TIDAK_DITEMUKAN: 'Libur ini sudah tidak ada. Daftar dimuat ulang.',
});
const PESAN_KODE_CADANGAN = Object.freeze({
  LIBUR_NASIONAL_SUDAH_ADA: 'Sudah ada libur dengan tanggal, jenis, dan cakupan yang sama.',
  // Bagian 37.1: dipakai bila server tidak mengirim pesan yang aman ditampilkan.
  KALENDER_SIBUK: 'Kalender sedang sibuk. Perubahan belum tersimpan, coba lagi sebentar lagi.',
});
// Menggantikan pesan server tanpa menutup dialog: isiannya masih bisa dibetulkan.
const PESAN_KODE_ISIAN = Object.freeze({
  DATA_TIDAK_DITEMUKAN: 'Tingkat atau kelas yang dipilih sudah tidak ada. Pilih ulang sasarannya.',
  SASARAN_KOSONG: 'Sasaran agenda tidak boleh kosong. Pilih tingkat atau kelas, atau pilih Semua sekolah.',
});
const KODE_DAFTAR_USANG = Object.freeze(Object.keys(PESAN_KODE));

const pesanServer = (data) => teksServerAman(data?.msg) ?? teksServerAman(data?.message);
const galatMuat = (pesan, tanpaUlang) => Object.assign(new Error(pesan), { pesanPengguna: pesan, tanpaUlang });

/** `retry` kueri: jawaban 4xx dan bentuk asing tidak berubah bila diulang. */
export const ulangiMuat = (jumlahGagal, galat) => !galat?.tanpaUlang && jumlahGagal < 3;

/** Mengembalikan badan jawaban yang `data` (atau `bidang`)-nya pasti array. */
async function ambilDaftar(klien, jalur, params, bidang = 'data') {
  let respons;
  try {
    respons = await klien.get(jalur, { params });
  } catch (err) {
    const status = err?.response?.status;
    if (adalahEndpointBelumAda(err)) throw galatMuat(PESAN_LAYANAN_BELUM_TERSEDIA, true);
    if (status === 403) throw galatMuat(PESAN_TANPA_AKSES, true);
    throw galatMuat(pesanServer(err?.response?.data) ?? PESAN_MUAT_GAGAL, status >= 400 && status < 500);
  }
  if (!Array.isArray(respons?.data?.[bidang])) throw galatMuat(PESAN_BENTUK_ASING, true);
  return respons.data;
}

async function tulis(permintaan) {
  const isi = (await permintaan)?.data;
  // 2xx tanpa `msg` maupun `data` (mis. halaman portal jaringan) tidak membuktikan apa pun: hasil belum pasti.
  if (!isi || typeof isi !== 'object' || (!isi.msg && !isi.data)) throw new Error(PESAN_BENTUK_ASING);
  return { pesan: teksServerAman(isi.msg), data: isi.data ?? null, dampak: isi.dampak ?? null };
}

const satu = (jalur, id) => `${jalur}/${encodeURIComponent(id)}`;

// Admin sekolah
// `saringan`: kosong, { tingkat_id }, atau { kelas_id }.
export const ambilAgenda = async (klien, { dari, sampai, ...saringan }) => (
  (await ambilDaftar(klien, JALUR.agendaAdmin, { dari, sampai, ...saringan })).data
);

export const ambilKalender = async (klien, { dari, sampai, ...saringan }) => {
  const { data, peringatan } = await ambilDaftar(klien, JALUR.kalenderAdmin, { dari, sampai, ...saringan });
  return { hari: data, peringatan: Array.isArray(peringatan) ? peringatan : [] };
};

/** Dua permintaan tetap, berapa pun jumlah tingkat dan kelas. */
export const ambilSasaran = async (klien) => {
  const [tingkat, kelas] = await Promise.all([
    ambilDaftar(klien, JALUR.tingkat),
    ambilDaftar(klien, JALUR.kelas, undefined, 'items'),
  ]);
  return susunSasaran(tingkat.data, kelas.items);
};

export const tambahAgenda = (klien, badan) => tulis(klien.post(JALUR.agendaAdmin, badan));
export const ubahAgenda = (klien, id, badan) => tulis(klien.put(satu(JALUR.agendaAdmin, id), badan));
/** `konfirmasi` ({ konfirmasi_lampau, alasan }) dikirim sebagai badan DELETE untuk tanggal lampau. */
export const hapusAgenda = (klien, id, konfirmasi) => (
  tulis(klien.delete(satu(JALUR.agendaAdmin, id), konfirmasi ? { data: konfirmasi } : undefined))
);

/** `alasan` hanya ada bila perubahan menyentuh tanggal lampau dan sudah dikonfirmasi. */
export function kirimAgenda(klien, { aksi, id, badan, alasan }) {
  const isi = alasan ? tambahKonfirmasiLampau(badan ?? {}, alasan) : badan;
  if (aksi === 'tambah') return tambahAgenda(klien, isi);
  if (aksi === 'ubah') return ubahAgenda(klien, id, isi);
  return hapusAgenda(klien, id, isi);
}

// Super admin
export const ambilLiburNasional = async (klien, tahun) => (
  (await ambilDaftar(klien, JALUR.liburNasional, { tahun })).data
);
export const tambahLiburNasional = (klien, badan) => tulis(klien.post(JALUR.liburNasional, badan));
export const tambahLiburNasionalMassal = (klien, butir, konfirmasi) => (
  tulis(klien.post(`${JALUR.liburNasional}/massal`, { butir, ...konfirmasi }))
);
export const ubahLiburNasional = (klien, id, badan) => tulis(klien.put(satu(JALUR.liburNasional, id), badan));
export const hapusLiburNasional = (klien, id, konfirmasi) => (
  tulis(klien.delete(satu(JALUR.liburNasional, id), konfirmasi ? { data: konfirmasi } : undefined))
);

/** `alasan` hanya ada untuk tanggal lampau atau dekat yang sudah dikonfirmasi. */
export function kirimLibur(klien, { aksi, id, badan, alasan }) {
  const konfirmasi = alasan ? { konfirmasi_lampau: true, alasan } : undefined;
  if (aksi === 'massal') return tambahLiburNasionalMassal(klien, badan, konfirmasi);
  if (aksi === 'ubah') return ubahLiburNasional(klien, id, { ...badan, ...konfirmasi });
  if (aksi === 'hapus') return hapusLiburNasional(klien, id, konfirmasi);
  return tambahLiburNasional(klien, { ...badan, ...konfirmasi });
}

// Guru
export const ambilAgendaGuru = async (klien, { dari, sampai }) => (
  (await ambilDaftar(klien, JALUR.agendaGuru, { dari, sampai })).data
);

/** Membaca galat simpan atau hapus menjadi pesan dan tindak lanjut layar. */
export function bacaGalatTulis(galat) {
  const { hasilTidakPasti, status, data, kode } = klasifikasiHasilTidakPasti(galat);
  const hasil = (pesan) => ({
    hasilTidakPasti,
    kode,
    pesan,
    // Server meminta konfirmasi tanggal lampau yang tidak diperkirakan layar (mis. beda jam).
    mintaKonfirmasiLampau: Boolean(kode?.includes('LAMPAU')),
    usang: KODE_DAFTAR_USANG.includes(kode),
  });
  if (hasilTidakPasti) return hasil(PESAN_HASIL_TIDAK_PASTI);
  if (adalahEndpointBelumAda(galat)) return hasil(PESAN_LAYANAN_BELUM_TERSEDIA);
  if (status === 403) return hasil(PESAN_TANPA_AKSES);
  if (PESAN_KODE[kode]) return hasil(PESAN_KODE[kode]);
  if (PESAN_KODE_ISIAN[kode]) return hasil(PESAN_KODE_ISIAN[kode]);
  const rincian = (Array.isArray(data?.errors) ? data.errors : [])
    .map((e) => teksServerAman(typeof e === 'string' ? e : e?.message ?? e?.msg))
    .filter(Boolean);
  return hasil(rincian.join(' ') || pesanServer(data) || PESAN_KODE_CADANGAN[kode] || PESAN_SIMPAN_GAGAL);
}
