// Contoh JSON operasional.MD 28.4, disalin apa adanya (kontrak final: backend e8cb4125, sama pada integrasi d1d9a815;
// data tiruan). Hanya dipakai berkas uji dan bukti peramban.

/** GET pratinjau, `keadaan` siap: dokumen templat yang tidak diubah (tanpa peringatan). */
export const CONTOH_SIAP = { "keadaan": "siap", "alasan": null, "sebab": null, "pesan": null,
  "sumber": { "versi_id": "b7d3c2a1-3333-4f66-9a77-000000000003", "dokumen_id": "6f0c0e0a-1111-4a22-9c33-000000000001",
    "versi": 1, "sha256": "3b5d5c3712955042212316173ccf37be800000000000000000000000000000aa",
    "nama_kelas": "VII A", "semester": "Ganjil", "tahun_ajaran": "2026/2027",
    "nama_word": "kktp-akidah-vii.docx", "diunggah_pada": "2026-12-22T09:00:00+07:00" },
  "pilihan": [],
  "validasi": { "status": "menunggu_validasi", "catatan": null },
  "diterapkan": null,
  "isi": { "ambang": { "ambang_bagian": 56, "kktp": 71, "ambang_pengayaan": 86, "asal": "dokumen" },
    "lingkup_materi": [ { "nama": "Bab 1 : Akhlak Terpuji (contoh)",
      "tp": [ { "kode": "1.1", "rumusan": "Peserta didik mampu menjelaskan contoh akhlak terpuji.", "teks_sumber": "Peserta didik mampu menjelaskan contoh akhlak terpuji." },
              { "kode": "1.2", "rumusan": "Peserta didik mampu memberi contoh sikap santun.", "teks_sumber": "Peserta didik mampu memberi contoh\nsikap santun." } ] } ] },
  "bukti": { "kop": [], "sebelum_tabel": [], "sesudah_tabel": [],
    "label_skala": [ { "interval": "0 - 55%", "keterangan": "(label templat kolom 1)" }, { "interval": "56 - 70%", "keterangan": "(label templat kolom 2)" },
      { "interval": "71 - 85%", "keterangan": "(label templat kolom 3)" }, { "interval": "86 - 100%", "keterangan": "(label templat kolom 4)" } ],
    "teks_lain": 0, "terpotong": false },
  "peringatan": [],
  "sasaran": [
    { "kelas_mapel_id": 31, "nama_kelas": "VII A", "penanda_struktur": "s1:9c1e", "ambang_sekarang": { "ambang_bagian": 41, "kktp": 66, "ambang_pengayaan": 86 }, "punya_struktur": false, "punya_nilai": false, "sudah_sama": false, "perlu_ganti": false, "ambang_akan_berubah": true, "ganti_wajib_bila_pakai_ambang": false, "boleh": true, "alasan": null },
    { "kelas_mapel_id": 33, "nama_kelas": "VII C", "penanda_struktur": "s1:5d20", "ambang_sekarang": { "ambang_bagian": 45, "kktp": 70, "ambang_pengayaan": 90 }, "punya_struktur": false, "punya_nilai": false, "sudah_sama": false, "perlu_ganti": false, "ambang_akan_berubah": true, "ganti_wajib_bila_pakai_ambang": true, "boleh": true, "alasan": null },
    { "kelas_mapel_id": 32, "nama_kelas": "VII B", "penanda_struktur": "s1:77ab", "ambang_sekarang": { "ambang_bagian": 41, "kktp": 70, "ambang_pengayaan": 90 }, "punya_struktur": true, "punya_nilai": true, "sudah_sama": false, "perlu_ganti": false, "ambang_akan_berubah": false, "ganti_wajib_bila_pakai_ambang": false, "boleh": false, "alasan": "STRUKTUR_SUDAH_DINILAI" } ] };

/** `peringatan` pada dokumen yang diberi tulisan tambahan. */
export const CONTOH_PERINGATAN = [ { "kode": "IDENTITAS_BEDA", "tingkat": "perlu_dicek", "pesan": "Nama mata pelajaran pada dokumen berbeda dari kelas ini" },
  { "kode": "TEKS_LAIN_DI_DOKUMEN", "tingkat": "perlu_dicek", "pesan": "Dokumen memuat 3 catatan di luar tabel KKTP yang tidak ditampilkan di sini. Periksa dokumen aslinya sebelum menerapkan", "jumlah": 3 },
  { "kode": "MENYEBUT_SEMESTER", "tingkat": "perlu_dicek", "pesan": "Ada nama bab atau rumusan TP yang menyebut semester. Cocokkan dengan teks asli dari Word sebelum menerapkan", "jumlah": 1, "tp": [ "1.2" ] } ];

/** GET pratinjau untuk keadaan lain, satu contoh per `keadaan`. */
export const CONTOH_KEADAAN = {
  tidak_berlaku: { "keadaan": "tidak_berlaku", "alasan": null, "sebab": null, "pesan": null, "sumber": null, "pilihan": [], "validasi": null, "diterapkan": null, "isi": null, "bukti": null, "peringatan": [], "sasaran": [] },
  kelas_lepas: { "keadaan": "kelas_lepas", "alasan": null, "sebab": null, "pesan": null, "sumber": null, "pilihan": [], "validasi": null, "diterapkan": null, "isi": null, "bukti": null, "peringatan": [], "sasaran": [] },
  belum_ada_kktp: { "keadaan": "belum_ada_kktp", "alasan": null, "sebab": null, "pesan": null, "sumber": null, "pilihan": [], "validasi": null, "diterapkan": null, "isi": null, "bukti": null, "peringatan": [], "sasaran": [] },
  perlu_memilih: { "keadaan": "perlu_memilih", "alasan": null, "sebab": null, "pesan": null, "sumber": null, "pilihan": [ { "versi_id": "b7d3c2a1-3333-4f66-9a77-000000000003", "versi": 1, "sha256": "3b5d5c3712955042212316173ccf37be800000000000000000000000000000aa", "nama_kelas": "VII B", "semester": "Ganjil", "nama_word": "kktp-b.docx", "diunggah_pada": "2026-12-22T09:00:00+07:00", "validasi_status": "disetujui" }, { "versi_id": "c8e4d3b2-4444-4a77-8b88-000000000004", "versi": 1, "sha256": null, "nama_kelas": "VII C", "semester": "Ganjil", "nama_word": null, "diunggah_pada": "2026-12-22T09:00:00+07:00", "validasi_status": "menunggu_validasi" } ], "validasi": null, "diterapkan": null, "isi": null, "bukti": null, "peringatan": [], "sasaran": [] },
  manual: { "keadaan": "manual", "alasan": "BELUM_ADA_WORD", "sebab": null, "pesan": null, "sumber": { "versi_id": "b7d3c2a1-3333-4f66-9a77-000000000003", "dokumen_id": "6f0c0e0a-1111-4a22-9c33-000000000001", "versi": 1, "sha256": null, "nama_kelas": "VII A", "semester": "Ganjil", "tahun_ajaran": "2026/2027", "nama_word": null, "diunggah_pada": "2026-12-22T09:00:00+07:00" }, "pilihan": [], "validasi": { "status": "disetujui", "catatan": null }, "diterapkan": null, "isi": null, "bukti": null, "peringatan": [], "sasaran": [] },
  tidak_dikenali: { "keadaan": "tidak_dikenali", "alasan": "SEMESTER_TIDAK_DIKETAHUI", "sebab": "SEMESTER_TIDAK_DIKETAHUI", "pesan": "Dokumen KKTP ini tidak memuat tabel untuk semester kelas ini, atau semesternya tidak tertulis jelas tepat di atas tabel. Dokumen dapat disesuaikan dengan templat KKTP lalu diunggah lagi, atau struktur kelas diisi secara manual.", "sumber": { "versi_id": "b7d3c2a1-3333-4f66-9a77-000000000003", "dokumen_id": "6f0c0e0a-1111-4a22-9c33-000000000001", "versi": 1, "sha256": "3b5d5c3712955042212316173ccf37be800000000000000000000000000000aa", "nama_kelas": "VII A", "semester": "Ganjil", "tahun_ajaran": "2026/2027", "nama_word": "kktp-akidah-vii.docx", "diunggah_pada": "2026-12-22T09:00:00+07:00" }, "pilihan": [], "validasi": { "status": "disetujui", "catatan": null }, "diterapkan": null, "isi": null, "bukti": null, "peringatan": [], "sasaran": [] },
  sudah_diterapkan: { "keadaan": "sudah_diterapkan", "alasan": null, "sebab": null, "pesan": null, "sumber": { "versi_id": "b7d3c2a1-3333-4f66-9a77-000000000003", "dokumen_id": "6f0c0e0a-1111-4a22-9c33-000000000001", "versi": 1, "sha256": "3b5d5c3712955042212316173ccf37be800000000000000000000000000000aa", "nama_kelas": "VII A", "semester": "Ganjil", "tahun_ajaran": "2026/2027", "nama_word": "kktp-akidah-vii.docx", "diunggah_pada": "2026-12-22T09:00:00+07:00" }, "pilihan": [], "validasi": { "status": "disetujui", "catatan": null }, "diterapkan": { "versi_id": "b7d3c2a1-3333-4f66-9a77-000000000003", "versi": 1, "pada": "2026-12-22T10:00:00+07:00", "diubah_manual": false }, "isi": null, "bukti": null, "peringatan": [], "sasaran": [ { "kelas_mapel_id": 31, "nama_kelas": "VII A", "penanda_struktur": "s1:b04d", "ambang_sekarang": { "ambang_bagian": 41, "kktp": 66, "ambang_pengayaan": 86 }, "punya_struktur": true, "punya_nilai": false, "sudah_sama": true, "perlu_ganti": false, "ambang_akan_berubah": false, "ganti_wajib_bila_pakai_ambang": false, "boleh": true, "alasan": null } ] },
  usang: { "keadaan": "usang", "alasan": null, "sebab": null, "pesan": null, "sumber": { "versi_id": "c8e4d3b2-4444-4a77-8b88-000000000004", "dokumen_id": "6f0c0e0a-1111-4a22-9c33-000000000001", "versi": 2, "sha256": "9e0b4c11d2a37f6680515253545556575859606162636465666768697071aabb", "nama_kelas": "VII A", "semester": "Ganjil", "tahun_ajaran": "2026/2027", "nama_word": "kktp-akidah-vii-revisi.docx", "diunggah_pada": "2026-12-22T09:00:00+07:00" }, "pilihan": [], "validasi": { "status": "perlu_revisi", "catatan": "Perbaiki ambang" }, "diterapkan": { "versi_id": "b7d3c2a1-3333-4f66-9a77-000000000003", "versi": 1, "pada": "2026-12-22T10:00:00+07:00", "diubah_manual": true }, "isi": { "ambang": null, "lingkup_materi": [ { "nama": "Bab 1 : Akhlak Terpuji (contoh)", "tp": [ { "kode": "1.1", "rumusan": "Peserta didik mampu menjelaskan contoh akhlak terpuji.", "teks_sumber": "Peserta didik mampu menjelaskan contoh akhlak terpuji." } ] } ] }, "bukti": { "kop": [], "sebelum_tabel": [], "sesudah_tabel": [], "label_skala": [], "teks_lain": 0, "terpotong": false }, "peringatan": [ { "kode": "AMBANG_TIDAK_DITEMUKAN", "tingkat": "info", "pesan": "Ambang kelas tidak diubah" }, { "kode": "SKALA_TIDAK_PASTI", "tingkat": "perlu_dicek", "pesan": "Skala nilai di dokumen tidak dapat dibaca dengan pasti, jadi ambang kelas tidak dapat diambil dari dokumen. Struktur tetap dapat diterapkan dan ambang kelas tetap" } ], "sasaran": [ { "kelas_mapel_id": 31, "nama_kelas": "VII A", "penanda_struktur": "s1:b04d", "ambang_sekarang": { "ambang_bagian": 41, "kktp": 66, "ambang_pengayaan": 86 }, "punya_struktur": true, "punya_nilai": false, "sudah_sama": false, "perlu_ganti": true, "ambang_akan_berubah": false, "ganti_wajib_bila_pakai_ambang": false, "boleh": true, "alasan": null } ] },
};

/** Badan POST terapkan. */
export const CONTOH_BADAN = { "versi_id": "b7d3c2a1-3333-4f66-9a77-000000000003",
  "sha256": "3b5d5c3712955042212316173ccf37be800000000000000000000000000000aa",
  "sasaran": [ { "kelas_mapel_id": 31, "penanda_struktur": "s1:9c1e" } ],
  "sudah_diperiksa": true, "ganti": false, "revisi_diketahui": false, "pakai_ambang": false };

/** Jawaban 200 terapkan. */
export const CONTOH_BERHASIL = { "msg": "Struktur diterapkan",
  "hasil": [ { "kelas_mapel_id": 31, "hasil": "diterapkan", "lingkup_materi": 4, "tp": 16, "pertemuan_ditautkan": 0, "pertemuan_dilepas": 0, "ambang_diterapkan": false, "penanda_struktur": "s1:b04d" },
             { "kelas_mapel_id": 33, "hasil": "tidak_berubah" } ] };

/** 409 dengan satu sasaran bermasalah. */
export const CONTOH_STRUKTUR_BERUBAH = { "msg": "Struktur berubah sejak pratinjau. Muat ulang pratinjau", "kode": "STRUKTUR_BERUBAH",
  "sasaran": [ { "kelas_mapel_id": 32, "kode": "STRUKTUR_BERUBAH" } ] };

/** 409 dengan beberapa sasaran bermasalah; `kode` utama = urutan terkecil. */
export const CONTOH_BANYAK_SASARAN = { "msg": "Kelas sudah berisi nilai. Sunting struktur secara manual", "kode": "STRUKTUR_SUDAH_DINILAI",
  "sasaran": [ { "kelas_mapel_id": 32, "kode": "STRUKTUR_SUDAH_DINILAI" }, { "kelas_mapel_id": 33, "kode": "STRUKTUR_SUDAH_ADA" } ] };
