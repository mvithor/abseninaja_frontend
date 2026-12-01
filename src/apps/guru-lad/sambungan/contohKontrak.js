// Contoh jawaban GET sambungan, disalin apa adanya dari operasional.MD 28.5.1 (backend d9321c1, data tiruan). Hanya
// dipakai berkas uji.

/* eslint-disable */
export const CONTOH_SAMBUNGAN = { "bisa_disambung": true, "tersambung": false, "penanda": "k1:7f3a9c0e5b2d4f6a8c1e3b5d7f9a0c2e",
  "perbedaan": {
    "identitas": [],
    "murid": { "ditambah": 1, "diubah": 1, "keluar": 1, "daftar": [
      { "jenis": "ditambah", "siswa_id": null, "nama": "Citra Contoh", "nis": "0003" },
      { "jenis": "diubah", "siswa_id": 504, "nama": "Dodi Contoh", "nis": "0004", "kembali": true },
      { "jenis": "keluar", "siswa_id": 503, "nama": "Titipan Contoh", "nis": null } ] },
    "kehadiran": {
      "diubah": 5, "diisi": 3,
      "jumlah": { "ditimpa": 1, "disamakan": 1, "dihapus": 1, "dipertahankan": 4, "ditambah": 3, "salinan_diubah": 1, "salinan_dihapus": 1, "tanggal_dipulihkan": 1, "pertemuan_dibuat": 1, "pertemuan_bentrok": 1 },
      "murid": [
        { "siswa_id": 501, "nama": "Rina Contoh", "nis": "0001" },
        { "siswa_id": 502, "nama": "Budi Contoh", "nis": "0002" },
        { "siswa_id": 504, "nama": "Dodi Contoh", "nis": "0004" },
        { "siswa_id": 503, "nama": "Titipan Contoh", "nis": null },
        { "siswa_id": null, "nama": "Citra Contoh", "nis": "0003" } ],
      "pertemuan": [
        { "pertemuan_id": 77, "nomor": 1, "tanggal": "2026-08-03", "tanggal_baru": null, "jam_mulai": "07:00", "jam_selesai": "08:20", "buatan_guru": false, "bentrok_tanggal": false },
        { "pertemuan_id": 78, "nomor": 2, "tanggal": "2026-08-10", "tanggal_baru": null, "jam_mulai": "07:00", "jam_selesai": "08:20", "buatan_guru": false, "bentrok_tanggal": true },
        { "pertemuan_id": 80, "nomor": 4, "tanggal": "2026-08-10", "tanggal_baru": null, "jam_mulai": null, "jam_selesai": null, "buatan_guru": true, "bentrok_tanggal": true },
        { "pertemuan_id": 79, "nomor": 3, "tanggal": "2026-08-18", "tanggal_baru": "2026-08-17", "jam_mulai": "07:00", "jam_selesai": "07:40", "buatan_guru": false, "bentrok_tanggal": false },
        { "pertemuan_id": null, "nomor": null, "tanggal": "2026-08-24", "tanggal_baru": null, "jam_mulai": "07:00", "jam_selesai": "08:20", "buatan_guru": false, "bentrok_tanggal": false } ],
      "isian_guru": [
        { "murid": 0, "pertemuan": 0, "jenis": "ditimpa", "lad": "I", "absenin": "H", "alasan": null, "dapat_diganti_kelak": false },
        { "murid": 1, "pertemuan": 0, "jenis": "disamakan", "lad": "S", "absenin": "S", "alasan": null, "dapat_diganti_kelak": false },
        { "murid": 2, "pertemuan": 0, "jenis": "dipertahankan", "lad": "I", "absenin": null, "alasan": "BELUM_ADA_DI_ABSENIN", "dapat_diganti_kelak": true },
        { "murid": 0, "pertemuan": 1, "jenis": "dihapus", "lad": "I", "absenin": null, "alasan": "STATUS_LIBUR", "dapat_diganti_kelak": false },
        { "murid": 3, "pertemuan": 1, "jenis": "dipertahankan", "lad": "A", "absenin": null, "alasan": "MURID_BUATAN_GURU", "dapat_diganti_kelak": false },
        { "murid": 1, "pertemuan": 2, "jenis": "dipertahankan", "lad": "S", "absenin": null, "alasan": "PERTEMUAN_BUATAN_GURU", "dapat_diganti_kelak": false },
        { "murid": 1, "pertemuan": 3, "jenis": "dipertahankan", "lad": "H", "absenin": null, "alasan": "STATUS_TIDAK_DIKENAL", "dapat_diganti_kelak": true } ],
      "perubahan": [
        { "murid": 2, "pertemuan": 1, "jenis": "salinan_dihapus", "lad": "H", "absenin": null },
        { "murid": 1, "pertemuan": 1, "jenis": "salinan_diubah", "lad": "H", "absenin": "A" },
        { "murid": 0, "pertemuan": 4, "jenis": "ditambah", "lad": null, "absenin": "H" },
        { "murid": 1, "pertemuan": 4, "jenis": "ditambah", "lad": null, "absenin": "H" },
        { "murid": 4, "pertemuan": 4, "jenis": "ditambah", "lad": null, "absenin": "H" } ] },
    "sumber_berubah": false } };

/** Kelas lepas tanpa beda apa pun: persetujuan tetap ditawarkan. */
export const CONTOH_TANPA_BEDA = { "bisa_disambung": true, "tersambung": false, "penanda": "k1:0c2e7f3a9c0e5b2d4f6a8c1e3b5d7f9a",
  "perbedaan": {
    "identitas": [],
    "murid": { "ditambah": 0, "diubah": 0, "keluar": 0, "daftar": [] },
    "kehadiran": {
      "diubah": 0, "diisi": 0,
      "jumlah": { "ditimpa": 0, "disamakan": 0, "dihapus": 0, "dipertahankan": 0, "ditambah": 0, "salinan_diubah": 0, "salinan_dihapus": 0, "tanggal_dipulihkan": 0, "pertemuan_dibuat": 0, "pertemuan_bentrok": 0 },
      "murid": [], "pertemuan": [], "isian_guru": [], "perubahan": [] },
    "sumber_berubah": false } };
