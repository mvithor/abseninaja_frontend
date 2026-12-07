/**
 * Aturan murni tanda tangan rekap per semester (backend operasional.MD 33.3), tanpa React, MUI, atau axios.
 */

import { adalahEndpointBelumAda } from '../../../utils/hasilTidakPasti.js';
import { JALUR_IDENTITAS, pesanServer } from './identitasSekolah.js';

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
