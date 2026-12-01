// Tombol yang boleh tampil menurut `izin` pada GET /lad/ping dan `kunci` objek kelas (operasional.MD 28.7, 28.7.1).
// Tanpa impor supaya dapat diuji dengan `node --test`.
//
// Aturannya satu: tombol disembunyikan HANYA bila server menyebut `false` (atau mengunci). Bidang yang tidak ada berarti
// boleh, sehingga backend lama tampil seperti sebelumnya. Peran, sumber kelas, dan jenis sekolah tidak ditebak.

export const bolehBuatKelas = (izin) => izin?.buat_kelas !== false;
export const bolehKelolaMurid = (izin) => izin?.kelola_murid !== false;

/** Akun yang kelas atau muridnya dikelola Abseninaja. Backend lama (tanpa `izin`) tidak termasuk. */
export const akunSekolah = (izin) => !bolehBuatKelas(izin) || !bolehKelolaMurid(izin);

/** Tambah, ubah, dan hapus murid pada satu kelas. Kelas contoh (KASUS) hanya baca untuk semua akun. */
export const bolehKelolaMuridKelas = (izin, kelas) => (
  bolehKelolaMurid(izin) && kelas?.kunci?.murid !== true && kelas?.jenis === 'NYATA'
);

/** Kelas tersambung, termasuk semester lama, tidak dapat dihapus; server menandainya dengan `kunci.identitas`. */
export const bolehHapusKelas = (kelas) => kelas?.kunci?.identitas !== true;

/** Penolakan menurut jenis akun. Bukan penolakan akses LAD: 403 gerbang tidak ber-`kode`. */
export const ditolakKarenaDikelola = (error) => (
  error?.response?.status === 403 && error.response.data?.kode === 'DIKELOLA_ABSENINAJA'
);
