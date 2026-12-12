// Teks jabatan dashboard kepala DIPUSATKAN pada satu sumber: `src/utils/sekolahSesi.js` (`labelJabatanKepala`,
// `labelJabatanKepalaKecil`: "Kepala Madrasah" untuk MI, MTs, MA; selain itu "Kepala Sekolah"), yang dibaca layar lewat
// `usePenggunaKepsek` (`jabatan`, `jabatanKecil`, `namaSekolah`). Berkas ini hanya bentuk kalimat yang memakai jabatan;
// tidak ada teks jabatan lain di berkas Kinerja Guru. Fungsi murni menerima `jabatanKecil` dan bawaannya "kepala sekolah".
import { LABEL_KEPALA_SEKOLAH, labelJabatanKepalaKecil } from '../../utils/sekolahSesi.js';

/** Bentuk kecil bawaan ("kepala sekolah") bila bentuk pendidikan tidak diketahui. */
export const JABATAN_KECIL_BAWAAN = LABEL_KEPALA_SEKOLAH.toLowerCase();
/** "kepala madrasah" untuk MI, MTs, MA; selain itu "kepala sekolah". */
export const jabatanKecilDariBentuk = labelJabatanKepalaKecil;

/** Huruf pertama kapital, untuk awal kalimat. */
export const kapital = (teks) => (teks ? teks[0].toUpperCase() + teks.slice(1) : '');

export const teksDikecualikan = (jabatanKecil = JABATAN_KECIL_BAWAAN) => `${kapital(jabatanKecil)} yang juga mengajar tidak diperingkat.`;
export const pesanAksesDitolak = (jabatanKecil = JABATAN_KECIL_BAWAAN) => `Akses ditolak. Akun ini tidak terdaftar sebagai ${jabatanKecil} aktif.`;
