// Contoh JSON operasional.MD 28.4, disalin apa adanya (backend 2cf04f91, cabang mvithor/pa-be-pl, data tiruan). Hanya
// dipakai berkas uji dan bukti peramban.

/** GET pratinjau, `keadaan` siap. */
export const CONTOH_SIAP = { "keadaan": "siap", "alasan": null, "sebab": null, "pesan": null,
  "sumber": { "versi_id": "b7d3c2a1-3333-4f66-9a77-000000000003", "dokumen_id": "6f0c0e0a-1111-4a22-9c33-000000000001",
    "versi": 1, "sha256": "3b5d5c3712955042212316173ccf37be800000000000000000000000000000aa",
    "nama_kelas": "VII A", "semester": "Ganjil", "tahun_ajaran": "2026/2027",
    "nama_word": "kktp-akidah-vii.docx", "diunggah_pada": "2026-12-22T09:00:00+07:00" },
  "pilihan": [],
  "validasi": { "status": "menunggu_validasi", "catatan": null },
  "diterapkan": null,
  "isi": { "ambang": { "ambang_bagian": 41, "kktp": 66, "ambang_pengayaan": 86, "asal": "dokumen" },
    "lingkup_materi": [ { "nama": "Bab 1 : Akhlak Terpuji (contoh)",
      "tp": [ { "kode": "1.1", "rumusan": "Peserta didik mampu menjelaskan contoh akhlak terpuji." } ] } ] },
  "peringatan": [ { "kode": "IDENTITAS_BEDA", "tingkat": "perlu_dicek", "pesan": "Nama mata pelajaran pada dokumen berbeda dari kelas ini" } ],
  "sasaran": [
    { "kelas_mapel_id": 31, "nama_kelas": "VII A", "penanda_struktur": "s1:9c1e", "ambang_sekarang": { "ambang_bagian": 41, "kktp": 66, "ambang_pengayaan": 86 }, "punya_struktur": false, "punya_nilai": false, "sudah_sama": false, "perlu_ganti": false, "boleh": true, "alasan": null },
    { "kelas_mapel_id": 32, "nama_kelas": "VII B", "penanda_struktur": "s1:77ab", "ambang_sekarang": { "ambang_bagian": 41, "kktp": 70, "ambang_pengayaan": 90 }, "punya_struktur": true, "punya_nilai": true, "sudah_sama": false, "perlu_ganti": false, "boleh": false, "alasan": "STRUKTUR_SUDAH_DINILAI" } ] };

/** GET pratinjau untuk keadaan lain, satu contoh per `keadaan`. */
export const CONTOH_KEADAAN = {
  tidak_berlaku: { "keadaan": "tidak_berlaku", "alasan": null, "sebab": null, "pesan": null, "sumber": null, "pilihan": [], "validasi": null, "diterapkan": null, "isi": null, "peringatan": [], "sasaran": [] },
  kelas_lepas: { "keadaan": "kelas_lepas", "alasan": null, "sebab": null, "pesan": null, "sumber": null, "pilihan": [], "validasi": null, "diterapkan": null, "isi": null, "peringatan": [], "sasaran": [] },
  belum_ada_kktp: { "keadaan": "belum_ada_kktp", "alasan": null, "sebab": null, "pesan": null, "sumber": null, "pilihan": [], "validasi": null, "diterapkan": null, "isi": null, "peringatan": [], "sasaran": [] },
  perlu_memilih: { "keadaan": "perlu_memilih", "alasan": null, "sebab": null, "pesan": null, "sumber": null, "pilihan": [ { "versi_id": "b7d3c2a1-3333-4f66-9a77-000000000003", "versi": 1, "sha256": "3b5d5c3712955042212316173ccf37be800000000000000000000000000000aa", "nama_kelas": "VII B", "semester": "Ganjil", "nama_word": "kktp-b.docx", "diunggah_pada": "2026-12-22T09:00:00+07:00", "validasi_status": "disetujui" }, { "versi_id": "c8e4d3b2-4444-4a77-8b88-000000000004", "versi": 1, "sha256": null, "nama_kelas": "VII C", "semester": "Ganjil", "nama_word": null, "diunggah_pada": "2026-12-22T09:00:00+07:00", "validasi_status": "menunggu_validasi" } ], "validasi": null, "diterapkan": null, "isi": null, "peringatan": [], "sasaran": [] },
  manual: { "keadaan": "manual", "alasan": "BELUM_ADA_WORD", "sebab": null, "pesan": null, "sumber": { "versi_id": "b7d3c2a1-3333-4f66-9a77-000000000003", "dokumen_id": "6f0c0e0a-1111-4a22-9c33-000000000001", "versi": 1, "sha256": null, "nama_kelas": "VII A", "semester": "Ganjil", "tahun_ajaran": "2026/2027", "nama_word": null, "diunggah_pada": "2026-12-22T09:00:00+07:00" }, "pilihan": [], "validasi": { "status": "disetujui", "catatan": null }, "diterapkan": null, "isi": null, "peringatan": [], "sasaran": [] },
  tidak_dikenali: { "keadaan": "tidak_dikenali", "alasan": "SEMESTER_TIDAK_DIKETAHUI", "sebab": "SEMESTER_TIDAK_DIKETAHUI", "pesan": "Dokumen KKTP ini tidak memuat tabel untuk semester kelas ini, atau semesternya tidak tertulis jelas tepat di atas tabel. Anda bisa menyesuaikan dokumen dengan templat KKTP lalu mengunggahnya lagi, atau mengisi struktur kelas secara manual.", "sumber": { "versi_id": "b7d3c2a1-3333-4f66-9a77-000000000003", "dokumen_id": "6f0c0e0a-1111-4a22-9c33-000000000001", "versi": 1, "sha256": "3b5d5c3712955042212316173ccf37be800000000000000000000000000000aa", "nama_kelas": "VII A", "semester": "Ganjil", "tahun_ajaran": "2026/2027", "nama_word": "kktp-akidah-vii.docx", "diunggah_pada": "2026-12-22T09:00:00+07:00" }, "pilihan": [], "validasi": { "status": "disetujui", "catatan": null }, "diterapkan": null, "isi": null, "peringatan": [], "sasaran": [] },
  sudah_diterapkan: { "keadaan": "sudah_diterapkan", "alasan": null, "sebab": null, "pesan": null, "sumber": { "versi_id": "b7d3c2a1-3333-4f66-9a77-000000000003", "dokumen_id": "6f0c0e0a-1111-4a22-9c33-000000000001", "versi": 1, "sha256": "3b5d5c3712955042212316173ccf37be800000000000000000000000000000aa", "nama_kelas": "VII A", "semester": "Ganjil", "tahun_ajaran": "2026/2027", "nama_word": "kktp-akidah-vii.docx", "diunggah_pada": "2026-12-22T09:00:00+07:00" }, "pilihan": [], "validasi": { "status": "disetujui", "catatan": null }, "diterapkan": { "versi_id": "b7d3c2a1-3333-4f66-9a77-000000000003", "versi": 1, "pada": "2026-12-22T10:00:00+07:00", "diubah_manual": false }, "isi": null, "peringatan": [], "sasaran": [ { "kelas_mapel_id": 31, "nama_kelas": "VII A", "penanda_struktur": "s1:b04d", "ambang_sekarang": { "ambang_bagian": 41, "kktp": 66, "ambang_pengayaan": 86 }, "punya_struktur": true, "punya_nilai": false, "sudah_sama": true, "perlu_ganti": false, "boleh": true, "alasan": null } ] },
  usang: { "keadaan": "usang", "alasan": null, "sebab": null, "pesan": null, "sumber": { "versi_id": "c8e4d3b2-4444-4a77-8b88-000000000004", "dokumen_id": "6f0c0e0a-1111-4a22-9c33-000000000001", "versi": 2, "sha256": "9e0b4c11d2a37f6680515253545556575859606162636465666768697071aabb", "nama_kelas": "VII A", "semester": "Ganjil", "tahun_ajaran": "2026/2027", "nama_word": "kktp-akidah-vii-revisi.docx", "diunggah_pada": "2026-12-22T09:00:00+07:00" }, "pilihan": [], "validasi": { "status": "perlu_revisi", "catatan": "Perbaiki ambang" }, "diterapkan": { "versi_id": "b7d3c2a1-3333-4f66-9a77-000000000003", "versi": 1, "pada": "2026-12-22T10:00:00+07:00", "diubah_manual": true }, "isi": { "ambang": null, "lingkup_materi": [ { "nama": "Bab 1 : Akhlak Terpuji (contoh)", "tp": [ { "kode": "1.1", "rumusan": "Peserta didik mampu menjelaskan contoh akhlak terpuji." } ] } ] }, "peringatan": [ { "kode": "AMBANG_TIDAK_DITEMUKAN", "tingkat": "info", "pesan": "Ambang kelas tidak diubah" } ], "sasaran": [ { "kelas_mapel_id": 31, "nama_kelas": "VII A", "penanda_struktur": "s1:b04d", "ambang_sekarang": { "ambang_bagian": 41, "kktp": 66, "ambang_pengayaan": 86 }, "punya_struktur": true, "punya_nilai": false, "sudah_sama": false, "perlu_ganti": true, "boleh": true, "alasan": null } ] },
};

/** Badan POST terapkan. */
export const CONTOH_BADAN = { "versi_id": "b7d3c2a1-3333-4f66-9a77-000000000003",
  "sha256": "3b5d5c3712955042212316173ccf37be800000000000000000000000000000aa",
  "sasaran": [ { "kelas_mapel_id": 31, "penanda_struktur": "s1:9c1e" } ],
  "sudah_diperiksa": true, "ganti": false, "revisi_diketahui": false };

/** Jawaban 200 terapkan. */
export const CONTOH_BERHASIL = { "msg": "Struktur diterapkan",
  "hasil": [ { "kelas_mapel_id": 31, "hasil": "diterapkan", "lingkup_materi": 4, "tp": 16, "pertemuan_ditautkan": 0, "pertemuan_dilepas": 0, "penanda_struktur": "s1:b04d" },
             { "kelas_mapel_id": 33, "hasil": "tidak_berubah" } ] };

/** 409 dengan satu sasaran bermasalah. */
export const CONTOH_STRUKTUR_BERUBAH = { "msg": "Struktur berubah sejak pratinjau. Muat ulang pratinjau", "kode": "STRUKTUR_BERUBAH",
  "sasaran": [ { "kelas_mapel_id": 32, "kode": "STRUKTUR_BERUBAH" } ] };

/** 409 dengan beberapa sasaran bermasalah; `kode` utama = urutan terkecil. */
export const CONTOH_BANYAK_SASARAN = { "msg": "Kelas sudah berisi nilai. Sunting struktur secara manual", "kode": "STRUKTUR_SUDAH_DINILAI",
  "sasaran": [ { "kelas_mapel_id": 32, "kode": "STRUKTUR_SUDAH_DINILAI" }, { "kelas_mapel_id": 33, "kode": "STRUKTUR_SUDAH_ADA" } ] };
