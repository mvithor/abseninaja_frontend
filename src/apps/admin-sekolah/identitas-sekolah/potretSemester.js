/**
 * Aturan murni tanda tangan rekap per semester (backend operasional.MD 33.3), tanpa React, MUI, atau axios.
 */

import {
  PESAN_LAYANAN_BELUM_TERSEDIA,
  adalahEndpointBelumAda,
  klasifikasiHasilTidakPasti,
} from '../../../utils/hasilTidakPasti.js';
import { JALUR_IDENTITAS, panjangKarakter, periksaBidang, pesanServer } from './identitasSekolah.js';

export const JALUR_POTRET = `${JALUR_IDENTITAS}/potret-semester`;

/** Sengaja tidak berawalan kunci identitas: muat ulang identitas tidak boleh ikut menyentuh daftar ini. */
export const kunciKueriPotret = (userId) => ['potret-semester-identitas', userId];

export const PESAN_MUAT_POTRET = 'Daftar tanda tangan per semester belum dapat dimuat. Periksa koneksi lalu coba lagi.';
const PESAN_BENTUK_ASING = 'Jawaban server tidak dikenali sehingga daftar semester tidak dapat ditampilkan.';

const adalahObjek = (nilai) => nilai !== null && typeof nilai === 'object' && !Array.isArray(nilai);

export const adalahButirPotret = (nilai) => adalahObjek(nilai)
  && typeof nilai.semester_ajaran_id === 'string'
  && (nilai.potret === null || adalahObjek(nilai.potret));

export const labelSemester = ({ semester, tahun_ajaran: tahun }) => {
  const nama = String(semester ?? '');
  return `Semester ${nama.charAt(0).toUpperCase()}${nama.slice(1)} ${tahun ?? ''}`.trim();
};

const galatMuat = (pesan) => Object.assign(new Error(pesan), { pesanPengguna: pesan });

/** Satu GET untuk seluruh semester. Server lama (rute belum ada) menjadi penanda, bukan galat. */
export async function ambilPotretSemester(klien) {
  let respons;
  try {
    respons = await klien.get(JALUR_POTRET);
  } catch (err) {
    if (adalahEndpointBelumAda(err)) return { belumTersedia: true };
    // Pesan 403 middleware tidak diteruskan: isinya bukan teks halaman ini.
    if (err?.response?.status === 403) throw galatMuat('Akun ini tidak memiliki akses ke daftar tanda tangan semester.');
    throw galatMuat(pesanServer(err?.response?.data) ?? PESAN_MUAT_POTRET);
  }
  const daftar = respons?.data?.data;
  if (!Array.isArray(daftar) || !daftar.every(adalahButirPotret)) throw galatMuat(PESAN_BENTUK_ASING);
  return { daftar };
}

export const BATAS_NAMA_POTRET = 100;
export const BIDANG_POTRET = Object.freeze(['kepala_sekolah', 'nip_kepala_sekolah']);
const PESAN_NAMA = `Nama kepala sekolah harus berupa teks tanpa karakter kontrol dan maksimal ${BATAS_NAMA_POTRET} karakter.`;

/** Nilai bukan teks dari jawaban rusak dibaca sebagai kosong agar `.trim()` tidak jatuh. */
export const isianDariPotret = (butir) => Object.fromEntries(
  BIDANG_POTRET.map((bidang) => {
    const nilai = butir?.potret?.[bidang];
    return [bidang, typeof nilai === 'string' ? nilai : ''];
  }),
);

export const bidangPotretBerubah = (dasar, isian) => BIDANG_POTRET
  .filter((bidang) => dasar[bidang].trim() !== isian[bidang].trim());

/** NIP mengikuti aturan identitas sekolah; nama memakai aturan yang sama dengan batas lebih pendek. */
const periksaIsian = (bidang, mentah) => {
  const { nilai, pesan } = periksaBidang(bidang, mentah);
  if (bidang !== 'kepala_sekolah') return pesan;
  return pesan || panjangKarakter(nilai ?? '') > BATAS_NAMA_POTRET ? PESAN_NAMA : '';
};

/** Hanya bidang yang diubah yang diperiksa, sehingga nilai warisan tidak menghalangi bidang lain. */
export function validasiPotret(dasar, isian) {
  const galat = {};
  for (const bidang of bidangPotretBerubah(dasar, isian)) {
    const pesan = periksaIsian(bidang, isian[bidang]);
    if (pesan) galat[bidang] = pesan;
  }
  return { galat, sah: Object.keys(galat).length === 0 };
}

/** Badan PUT: hanya yang diubah; `null` mengosongkan. `nama_sekolah` tidak pernah dikirim. */
export const susunBadanPotret = (dasar, isian) => Object.fromEntries(
  bidangPotretBerubah(dasar, isian).map((bidang) => [bidang, isian[bidang].trim() || null]),
);

/** 200 tanpa butir semester yang dikirim tidak membuktikan apa pun, sehingga dilempar tanpa `response`. */
export async function simpanPotret(klien, semesterId, badan) {
  const respons = await klien.put(`${JALUR_POTRET}/${encodeURIComponent(semesterId)}`, badan);
  const data = respons?.data?.data;
  if (!adalahButirPotret(data) || data.semester_ajaran_id !== semesterId) {
    throw new Error('Jawaban server atas perubahan tanda tangan semester tidak dikenali.');
  }
  return { pesan: pesanServer(respons.data) ?? 'Identitas semester berhasil disimpan.', data };
}

export const gabungPotretSesudahMuatUlang = (dasarLama, isian, dasarBaru) => {
  const diubah = bidangPotretBerubah(dasarLama, isian);
  return Object.fromEntries(
    BIDANG_POTRET.map((bidang) => [bidang, diubah.includes(bidang) ? isian[bidang] : dasarBaru[bidang]]),
  );
};

export const PESAN_HASIL_TIDAK_PASTI_POTRET = (
  'Koneksi terputus atau server tidak menjawab dengan pasti. Hasil penyimpanan tanda tangan semester belum dapat dipastikan.'
);

const PESAN_KODE = Object.freeze({
  SEMESTER_TIDAK_DITEMUKAN: 'Semester ini tidak ditemukan. Daftar semester dimuat ulang.',
  SEMESTER_AKTIF: 'Semester ini sedang aktif sehingga memakai identitas sekolah saat ini. Ubah nama atau NIP pada formulir identitas.',
  SEMESTER_BELUM_BERJALAN: 'Semester ini belum pernah berjalan sehingga tanda tangannya belum dapat diisi.',
  NAMA_SEKOLAH_KOSONG: 'Nama sekolah belum diisi sehingga tanda tangan semester belum dapat disimpan. Hubungi pengelola layanan.',
  SEMESTER_SEDANG_DIPROSES: 'Semester sekolah sedang diproses. Tunggu sebentar lalu tekan Simpan lagi.',
});

/** Penolakan yang berarti daftar di layar sudah tidak sesuai dengan server. */
const KODE_KEADAAN_BERUBAH = new Set(['SEMESTER_TIDAK_DITEMUKAN', 'SEMESTER_AKTIF', 'SEMESTER_BELUM_BERJALAN']);

export function bacaGalatPotret(galat) {
  const { hasilTidakPasti, status, data, kode } = klasifikasiHasilTidakPasti(galat);
  const hasil = { hasilTidakPasti, pesan: '', bidang: {}, muatUlang: KODE_KEADAAN_BERUBAH.has(kode) };
  if (hasilTidakPasti) return { ...hasil, pesan: PESAN_HASIL_TIDAK_PASTI_POTRET, muatUlang: true };
  if (adalahEndpointBelumAda(galat)) return { ...hasil, pesan: PESAN_LAYANAN_BELUM_TERSEDIA };
  if (Object.hasOwn(PESAN_KODE, kode ?? '')) return { ...hasil, pesan: PESAN_KODE[kode] };
  if (status === 403) return { ...hasil, pesan: 'Akun ini tidak memiliki akses untuk mengubah tanda tangan semester.' };
  const pesan = pesanServer(data) ?? 'Tanda tangan semester tidak dapat disimpan. Periksa isian lalu coba lagi.';
  const bidang = status !== 422 ? null
    : /^Nama kepala sekolah /.test(pesan) ? 'kepala_sekolah'
      : /^NIP kepala sekolah /.test(pesan) ? 'nip_kepala_sekolah' : null;
  return { ...hasil, pesan, bidang: bidang ? { [bidang]: pesan } : {} };
}

/** Keterangan sesudah daftar dimuat ulang: hanya menyebut isi server, bukan nasib kiriman. */
export function ringkasanPotretSesudahMuatUlang({ semesterId, label }, daftar = []) {
  const butir = daftar.find((satu) => satu.semester_ajaran_id === semesterId);
  let isi = 'semester tersebut tidak ada lagi di daftar.';
  if (butir?.aktif) isi = 'semester tersebut sedang aktif dan memakai identitas sekolah saat ini.';
  else if (butir && !butir.potret) isi = 'belum ada tanda tangan tersimpan.';
  else if (butir) {
    isi = `nama ${butir.potret.kepala_sekolah || 'dikosongkan'}, NIP ${butir.potret.nip_kepala_sekolah || 'dikosongkan'}.`;
  }
  return `Hasil penyimpanan ${label} sebelumnya belum dapat dipastikan. Data server saat ini: ${isi}`;
}
