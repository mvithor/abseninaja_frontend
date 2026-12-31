// Segmen TETAP jalur API yang boleh dikirim apa adanya. Segmen lain (id, token, nama, kunci) menjadi `:id`.
// Daftar yang tertinggal tidak membocorkan apa pun: jalurnya hanya tampil kurang rinci di Sentry.
export const KOSAKATA_API = new Set(`
  api v1 v2
  absensi absensi-mapel-hari-ini activation admin admin-kantin admin-mitra-industri admin-sekolah akses aktifkan
  aktivasi aktivasi-akun aktivasi_wali alpha-per-kelas alumni android anggota applicants approved arsip arsip-rekap assign
  assign-context
  auth balasan belanja bentuk-pendidikan berkas breakdown-v2 buka-kunci bulk-pulang bulk-verify by-kelas cabut cancel
  catalog catatan classes close compliance-mapel-guru count-siswa dashboard data-siswa-kelas data-wali-siswa deadline
  detail dokumen dompet download dropdown edit ekskul eligible-enrollments evaluasi event-types export file fitur
  fitur-status fitur-tambahan form formulir ganti-sandi ganti-sandi-awal ganti-sandi-awal-admin generate-absensi-tanggal
  generate-qr guru guru-bk guru-lad guru-mandiri guru-mapel hari import ios izin izin-siswa jadwal jadwal-ekskul jadwal-mapel
  jadwal-tahapan jenis jurnal jurusan kandidat kantin kartu-pelajar katalog kategori-pegawai kategori-waktu kehadiran
  kelas keluarkan kelulusan kepala-jurusan konfigurasi-jurusan konteks kumpul lad lampiran lampiran-url laporan
  laporan-kehadiran-gerbang limit list lm login login-history logout manual mapel mapel-skkni-mapping masuk masukan
  mata-pelajaran menu mitra-industri mobile monitoring nonaktif nonaktifkan notification-template offering open
  participant pegawai pemetaan pencairan pendaftaran pengaduan pengaturan-jam perangkat-ajar perizinan perizinan-pegawai
  perizinan-siswa perlu-pengganti persona-penugasan pertemuan pin ping placement placements ppdb ppdb-berkas
  ppdb-komponen-tes ppdb-nilai-monitor ppdb-overview ppdb-panitia ppdb-participants ppdb-pendaftar ppdb-period
  ppdb-period-status ppdb-proctor ppdb-room ppdb-ruang-tes ppdb-sesi-jadwal ppdb-sesi-room ppdb-tahapan
  ppdb-test-component ppdb-test-participants ppdb-test-results ppdb-test-session ppdb-test-session-participants ppdb-test-session-rooms
  ppdb-track ppdb-wave ppdb-wave-track ppdb-wave-track-requirement prefs prestasi-madrasah prestasi-siswa preview
  profil profile-siswa promote proyek pulang qr queue readiness-profile recommendations referensi regenerate rekap
  rekonsiliasi remedial reopen reschedule resend reset reversal revoke ringkasan riwayat riwayat-pkl saran seat sekolah
  semester semester-ajaran semesters session siswa siswa-pkl skkni-unit staf statistik statistik-kehadiran status
  status-kehadiran students subkategori summary super-admin tahun-ajaran tahun-ajaran-target tambah template
  template-kategori terpakai tersedia tim tingkat today toggle-active topup tp transaksi transfer transfer-kelas
  tren-7-hari tugas-lampiran tugas-mapel unggah upload-file urutan users validasi versi-aplikasi wa wa-template
  waka-kurikulum waktu
  wali-kelas wali-siswa wizard
`.trim().split(/\s+/));
