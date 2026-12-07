/**
 * Aturan murni tanda tangan rekap per semester (backend operasional.MD 33.3), tanpa React, MUI, atau axios.
 */

import { adalahEndpointBelumAda } from '../../../utils/hasilTidakPasti.js';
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
    throw galatMuat(pesanServer(err?.response?.data) ?? PESAN_MUAT_POTRET);
  }
  const daftar = respons?.data?.data;
  if (!Array.isArray(daftar) || !daftar.every(adalahButirPotret)) throw galatMuat(PESAN_BENTUK_ASING);
  return { daftar };
}

export const BATAS_NAMA_POTRET = 100;
export const BIDANG_POTRET = Object.freeze(['kepala_sekolah', 'nip_kepala_sekolah']);
const PESAN_NAMA = `Nama kepala sekolah harus berupa teks tanpa karakter kontrol dan maksimal ${BATAS_NAMA_POTRET} karakter.`;

export const isianDariPotret = (butir) => Object.fromEntries(
  BIDANG_POTRET.map((bidang) => [bidang, butir?.potret?.[bidang] ?? '']),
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
