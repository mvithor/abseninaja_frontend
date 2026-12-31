import { lazy } from "react";
import { Navigate } from "react-router-dom";
import ProtectedRoute from "src/components/protected-route/ProtectedRoutes";
import PanggungRute from "src/components/glass/PanggungRute";
import { ISI_DATA_ANAK_SIAP, URL_WALI } from "src/apps/wali/navWali";
import GerbangMasukLad from "src/components/protected-route/GerbangMasukLad";
import GerbangKonteksBk from "src/components/pemetaan-siswa/GerbangKonteksBk";
import GerbangKonteksKantin from "src/apps/admin-kantin/GerbangKonteksKantin";
import GerbangKantin from "src/apps/kantin-gerbang/GerbangKantin";
import Loadable from "src/layouts/full/shared/loadable/Loadable";
import { PERAN_GURU_LAD } from "src/portals/registry";
import { landingRoutes } from "../views/landing/routes";
import { buatRuteAktivasi } from "./ruteAktivasi";
import { JALUR_CARI_VERIFIKASI, JALUR_VERIFIKASI } from "../apps/verifikasi-dokumen/aturanVerifikasi";
import { pasangPenangkapKode } from "../apps/verifikasi-dokumen/penangkapKode";
import { bersihkanSisaPembekalan } from "../apps/kepala-jurusan/pembekalan-pkl/sisaPembekalan";
import GerbangWhatsapp from "src/apps/admin-sekolah/whatsApp/GerbangWhatsapp";
import GerbangFiturPresensi from "src/apps/presensi-pegawai/GerbangFiturPresensi";
import GerbangGantiSandiAkun from "src/apps/auth/GerbangGantiSandiAkun";
import { ruteLayarWaka } from "./ruteLayarWaka";

// Layout
const FullLayout = Loadable(lazy(() => import('../layouts/full/FullLayout')));
const BlankLayout = Loadable(lazy(() => import('../layouts/blank/BlankLayout')));
const LayoutWali = Loadable(lazy(() => import('../layouts/wali/LayoutWali')));
const BerandaWali = Loadable(lazy(() => import('../views/apps/wali/BerandaWali')));
const IsiDataWali = Loadable(lazy(() => import('../views/apps/wali/IsiDataWali')));
const DataAnakWali = Loadable(lazy(() => import('../views/apps/wali/DataAnakWali')));
// Fitur pemantauan orang tua (PRD Frontend Mobile Wali): API /api/v1/mobile/wali-siswa.
const KehadiranWali = Loadable(lazy(() => import('../views/apps/wali/KehadiranWali')));
const JadwalWali = Loadable(lazy(() => import('../views/apps/wali/JadwalWali')));
const TugasWali = Loadable(lazy(() => import('../views/apps/wali/TugasWali')));
const TugasDetailWali = Loadable(lazy(() => import('../views/apps/wali/TugasDetailWali')));
const NilaiWali = Loadable(lazy(() => import('../views/apps/wali/NilaiWali')));
const IzinWali = Loadable(lazy(() => import('../views/apps/wali/IzinWali')));
const AjukanIzinWali = Loadable(lazy(() => import('../views/apps/wali/AjukanIzinWali')));
const PrestasiWali = Loadable(lazy(() => import('../views/apps/wali/PrestasiWali')));
const PrestasiDetailWali = Loadable(lazy(() => import('../views/apps/wali/PrestasiDetailWali')));
const EkskulWali = Loadable(lazy(() => import('../views/apps/wali/EkskulWali')));
const GuruStaffWali = Loadable(lazy(() => import('../views/apps/wali/GuruStaffWali')));
const NotifikasiWali = Loadable(lazy(() => import('../views/apps/wali/NotifikasiWali')));
const ProfilWali = Loadable(lazy(() => import('../views/apps/wali/ProfilWali')));
const LainnyaWali = Loadable(lazy(() => import('../views/apps/wali/LainnyaWali')));
const IzinDetailWali = Loadable(lazy(() => import('../views/apps/wali/IzinDetailWali')));
const KantinWali = Loadable(lazy(() => import('../views/apps/wali/KantinWali')));
const PengumumanWali = Loadable(lazy(() => import('../views/apps/wali/PengumumanWali')));
const PengumumanDetailWali = Loadable(lazy(() => import('../views/apps/wali/PengumumanDetailWali')));
const GuruPengumuman = Loadable(lazy(() => import('../views/apps/guru-sekolah/PengumumanPage')));
const GuruPengumumanDetail = Loadable(lazy(() => import('../views/apps/guru-sekolah/PengumumanDetailPage')));

// Laporan Kalender (pekan efektif, realisasi mengajar, kehadiran semester)
const AdminSekolahLaporanKalender = Loadable(lazy(() => import('../views/apps/admin-sekolah/LaporanKalenderPage')));
const WakaLaporanKalender = Loadable(lazy(() => import('../views/apps/waka-kurikulum/LaporanKalenderPage')));
const WakaBebanMengajar = Loadable(lazy(() => import('../views/apps/waka-kurikulum/BebanMengajarPage')));
const WakaCakupanTp = Loadable(lazy(() => import('../apps/waka-kurikulum/cakupan-tp/HalamanCakupanTp')));
const KepsekLaporanKalender = Loadable(lazy(() => import('../views/apps/kepala-sekolah/LaporanKalenderPage')));
const GuruLaporanKalender = Loadable(lazy(() => import('../views/apps/guru-sekolah/LaporanKalenderPage')));

/* ****Dashboard Super Admin***** */
const DashboardSuperAdmin = Loadable(lazy(() => import('../views/dashboard/SuperAdmin')));

// Pendaftaran Sekolah
const PendaftaranSekolahList = Loadable(lazy(() => import('../views/apps/super-admin/pendaftaran-sekolah/PendaftaranSekolahList')));
const PendaftaranSekolahAdd = Loadable(lazy(() => import('../views/apps/super-admin/pendaftaran-sekolah/PendaftaranSekolahAdd')));
const PendaftaranSekolahEdit = Loadable(lazy(() => import('../views/apps/super-admin/pendaftaran-sekolah/PendaftaranSekolahEdit')));
// Data Admin Sekolah
const AdminSekolahList = Loadable(lazy(() => import('../views/apps/super-admin/admin-sekolah/AdminSekolahList')));
const AdminSekolahAdd = Loadable(lazy(() => import('../views/apps/super-admin/admin-sekolah/AdminSekolahAdd')));
// Fitur Tambahan Sekolah
const FiturTambahanSekolahList = Loadable(lazy(() => import('../views/apps/super-admin/fitur-tambahan-sekolah/FiturTambahanSekolahList')));
const FiturTambahanSekolahEdit = Loadable(lazy(() => import('../views/apps/super-admin/fitur-tambahan-sekolah/FiturTambahanEdit')));
// Guru Mandiri (LAD standalone)
const GuruMandiriList = Loadable(lazy(() => import('../views/apps/super-admin/guru-mandiri/GuruMandiriList')));
const GuruMandiriAdd = Loadable(lazy(() => import('../views/apps/super-admin/guru-mandiri/GuruMandiriAdd')));
// Libur Nasional
const LiburNasionalList = Loadable(lazy(() => import('../views/apps/super-admin/libur-nasional/LiburNasionalList')));
const LiburNasionalTempel = Loadable(lazy(() => import('../views/apps/super-admin/libur-nasional/LiburNasionalTempel')));
/* Versi Aplikasi Mobile */
const VersiAplikasi = Loadable(lazy(() => import('../views/apps/super-admin/versi-aplikasi/VersiAplikasi')));
/* Persetujuan Keuangan Kantin EduPay */
const PersetujuanKantinSuperAdmin = Loadable(lazy(() => import('../views/apps/super-admin/kantin/PersetujuanKantinPage')));



/* ****Dashboard Admin Sekolah***** */
const DashboardAdminSekolah = Loadable(lazy(() => import('../views/dashboard/AdminSekolah')));
// Pengumuman sekolah
const AdminSekolahPengumuman = Loadable(lazy(() => import('../views/apps/admin-sekolah/pengumuman/PengumumanList')));
// Sesi mengajar harian
const AdminSekolahSesi = Loadable(lazy(() => import('../views/apps/admin-sekolah/sesi/SesiMengajarPage')));
const AdminSekolahNotifikasi = Loadable(lazy(() => import('../views/apps/admin-sekolah/notifikasi/NotifikasiAdmin')));
// Identitas Sekolah dan kop surat
const IdentitasSekolah = Loadable(lazy(() => import('../views/apps/admin-sekolah/identitas-sekolah/IdentitasSekolah')));

// Absensi 
const AbsensiList = Loadable(lazy(() => import('../views/apps/admin-sekolah/absensi/AbsensiList')));
const QrCodeScanView = Loadable(lazy(() => import('../views/apps/admin-sekolah/absensi/QrCodeScanView')));
const AbsensiAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/absensi/AbsensiAdd')));
const AbsensiEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/absensi/AbsensiEdit')));
// Data Siswa
const SiswaList = Loadable(lazy(() => import('../views/apps/admin-sekolah/data-siswa/SiswaList')));
const SiswaAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/data-siswa/SiswaAdd')));
const SiswaEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/data-siswa/SiswaEdit')));
const MuridTidakDiSekolahList = Loadable(lazy(() => import('../views/apps/admin-sekolah/data-siswa/MuridTidakDiSekolahList')));
// Data Pegawai Guru
const PegawaiGuruList = Loadable(lazy(() => import('../views/apps/admin-sekolah/data-guru/PegawaiGuruList')));
const PegawaiGuruAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/data-guru/PegawaiGuruAdd')));
const PegawaiGuruEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/data-guru/PegawaiGuruEdit')));
// Data Pegawai Staff
const PegawaiStafList = Loadable(lazy(() => import('../views/apps/admin-sekolah/data-staf/PegawaiStafList')));
const PegawaiStafAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/data-staf/PegawaiStafAdd')));
const PegawaiStafEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/data-staf/PegawaiStafEdit')));
// Pegawai Nonaktif dan Perlu Pengganti
const PegawaiNonaktifList = Loadable(lazy(() => import('../views/apps/admin-sekolah/pegawai-nonaktif/PegawaiNonaktifList')));
const PerluPenggantiList = Loadable(lazy(() => import('../views/apps/admin-sekolah/pegawai-nonaktif/PerluPenggantiList')));
// Data Wali Siswa
const WaliSiswaList = Loadable(lazy(() => import('../views/apps/admin-sekolah/data-wali-siswa/WaliSiswaList')));
const WaliSiswaAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/data-wali-siswa/WaliSiswaAdd')));
const WaliSiswaEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/data-wali-siswa/WaliSiswaEdit')));
// Kategori Pegawai
const KategoriPegawaiList = Loadable(lazy(() => import('../views/apps/admin-sekolah/kategori-pegawai/KategoriPegawaiList')));
const KategoriPegawaiEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/kategori-pegawai/KategoriPegawaiEdit')));
const KategoriPegawaiAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/kategori-pegawai/KategoriPegawaiAdd')));
const KategoriPegawaiDetailList = Loadable(lazy(() => import('../views/apps/admin-sekolah/kategori-pegawai/KategoriPegawaiDetailList')));
const KategoriPegawaiDetailAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/kategori-pegawai/KategoriPegawaiDetailAdd')));
const KategoriPegawaiDetailEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/kategori-pegawai/KategoriPegawaiDetailEdit')));
// Perizinan Pegawai
const PerizinanPegawaiList = Loadable(lazy(() => import('../views/apps/admin-sekolah/perizinan-pegawai/PerizinanPegawaiList')));
const PerizinanPegawaiEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/perizinan-pegawai/PerizinanPegawaiEdit')));
// Perizinan Siswa
const PerizinanSiswaList = Loadable(lazy(() => import('../views/apps/admin-sekolah/perizinan-siswa/PerizinanSiswaList')));
const PerizinanSiswaEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/perizinan-siswa/PerizinanSiswaEdit')));
// Generate QR-Code
const QrCodeGenerateList = Loadable(lazy(() => import('../views/apps/admin-sekolah/qr-code/QrCodeGenerateList')));
// Ekskul Sekolah
const EkskulList = Loadable(lazy(() => import('../views/apps/admin-sekolah/ekskul/EkskulList')));
const EkskulAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/ekskul/EkskulAdd')));
const EkskulEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/ekskul/EkskulEdit')));
const RekapEkskul = Loadable(lazy(() => import('../views/apps/admin-sekolah/ekskul/RekapEkskul')));
// Anggota Ekskul
const EkskulSiswaList = Loadable(lazy(() => import('../views/apps/admin-sekolah/anggota-ekskul/EkskulSiswaList')));
const EkskulSiswaDetail = Loadable(lazy(() => import('../views/apps/admin-sekolah/anggota-ekskul/EkskulSiswaDetail')));
// Kelas
const KelasList = Loadable(lazy(() => import('../views/apps/admin-sekolah/kelas/KelasList')));
const KelasDetail = Loadable(lazy(() => import('../views/apps/admin-sekolah/kelas/KelasDetail')));
const KelasAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/kelas/KelasAdd')));
const KelasEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/kelas/KelasEdit')));
// Jurusan
const JurusanList = Loadable(lazy(() => import('../views/apps/admin-sekolah/jurusan/JurusanList')));
const JurusanAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/jurusan/JurusanAdd')));
const JurusanEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/jurusan/JurusanEdit')));
// Kepala Jurusan
const KepalaJurusanAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/kepala-jurusan/KepalaJurusanAdd')));

// Alumni
const AlumniList = Loadable(lazy(() => import('../views/apps/admin-sekolah/alumni/AlumniList')));
const AlumniImport = Loadable(lazy(() => import('../views/apps/admin-sekolah/alumni/AlumniImport')));
// Mata Pelajaran
const MataPelajaranList = Loadable(lazy(() => import('../views/apps/admin-sekolah/mata-pelajaran/MataPelajaranList')));
const MataPelajaranAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/mata-pelajaran/MataPelajaranAdd')));
const MataPelajaranEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/mata-pelajaran/MataPelajaranEdit')));
const MataPelajaranDetail = Loadable(lazy(() => import('../views/apps/admin-sekolah/mata-pelajaran/MataPelajaranDetail')));
// Jadwal Mapel
const JadwalMapelList = Loadable(lazy(() => import('../views/apps/admin-sekolah/jadwal-mapel/JadwalMapelList')));
const JadwalMapelAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/jadwal-mapel/JadwalMapelAdd')));
const JadwalMapelEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/jadwal-mapel/JadwalMapelEdit')));
// Jadwal Ekskul
const JadwalEkskulList = Loadable(lazy(() => import('../views/apps/admin-sekolah/jadwal-ekskul/JadwalEkskulList')));
const JadwalEkskulAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/jadwal-ekskul/JadwalEkskulAdd')));
const JadwalEkskulEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/jadwal-ekskul/JadwalEkskulEdit')));
// Guru Mapel
const GuruMapelList = Loadable(lazy(() => import('../views/apps/admin-sekolah/guru-mapel/GuruMapelList')));
const GuruMapelAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/guru-mapel/GuruMapelAdd')));
const GuruMapelEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/guru-mapel/GuruMapelEdit')));
const AdminSekolahBebanMengajar = Loadable(lazy(() => import('../views/apps/admin-sekolah/BebanMengajarPage')));

// Guru piket (admin sekolah)
const JadwalGuruPiketPage = Loadable(lazy(() => import('../views/apps/admin-sekolah/guru-piket/JadwalGuruPiketPage')));
const GuruPenggantiPage = Loadable(lazy(() => import('../views/apps/admin-sekolah/guru-piket/GuruPenggantiPage')));
// Tingkat Kelas
const TingkatList = Loadable(lazy(() => import('../views/apps/admin-sekolah/tingkat/TingkatList')));
const TingkatAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/tingkat/TingkatAdd')));
const TingkatEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/tingkat/TingkatEdit')));
// Wali Kelas
const WaliKelasList = Loadable(lazy(() => import('../views/apps/admin-sekolah/wali-kelas/WaliKelasList')));
const WaliKelasAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/wali-kelas/WaliKelasAdd')));
const WaliKelasEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/wali-kelas/WaliKelasEdit')));
// WhatsApp
const WhatsAppList = Loadable(lazy(() => import('../views/apps/admin-sekolah/whatsApp/WhatsAppList')));
// Template WhatsApp
const WaTemplateList = Loadable(lazy(() => import('../views/apps/admin-sekolah/wa-template/WaTemplateList')));
const WaTemplateAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/wa-template/WaTemplateAdd')));
const WaTemplateEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/wa-template/WaTemplateEdit')));
// Kategori Template
const KategoriTemplateList = Loadable(lazy(() => import('../views/apps/admin-sekolah/kategori-template/KategoriTemplateList')));
const KategoriTemplateAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/kategori-template/KategoriTemplateAdd')));
const KategoriTemplateEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/kategori-template/KategoriTemplateEdit')));
// Notifikasi Template Mobile
const NotifikasiTemplateList = Loadable(lazy(() => import('../views/apps/admin-sekolah/notifikasi-template/NotifikasiTemplateList')));
const NotifikasiTemplateAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/notifikasi-template/NotifikasiTemplateAdd')));
const NotifikasiTemplateEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/notifikasi-template/NotifikasiTemplateEdit')));
// Pengaturan Jam
const PengaturanJamList = Loadable(lazy(() => import('../views/apps/admin-sekolah/pengaturan-jam/PengaturanJamList')));
const PengaturanJamEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/pengaturan-jam/PengaturanJamEdit')));
// Agenda Akademik
const AgendaList = Loadable(lazy(() => import('../views/apps/admin-sekolah/agenda-akademik/AgendaList')));
// Presensi Pegawai (portal pegawai, rekap kepala sekolah, pengaturan admin sekolah)
const PresensiGuru = Loadable(lazy(() => import('../views/apps/presensi-pegawai/PresensiGuru')));
const UnduhPresensi = Loadable(lazy(() => import('../views/apps/presensi-pegawai/UnduhPresensi')));
const KehadiranPegawai = Loadable(lazy(() => import('../views/apps/kepala-sekolah/kehadiran-pegawai/KehadiranPegawai')));
const PengaturanPresensiPegawai = Loadable(lazy(() => import('../views/apps/admin-sekolah/presensi-pegawai/PengaturanPresensiPegawai')));
// Hari
const HariList = Loadable(lazy(() => import('../views/apps/admin-sekolah/hari/HariList')));
const HariAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/hari/HariAdd')));
const HariEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/hari/HariEdit')));
// Waktu
const WaktuList = Loadable(lazy(() => import('../views/apps/admin-sekolah/waktu/WaktuList')));
const WaktuAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/waktu/WaktuAdd')));
const WaktuEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/waktu/WaktuEdit')));
// Kategori Waktu
const KategoriWaktuList = Loadable(lazy(() => import('../views/apps/admin-sekolah/kategori-waktu/KategoriWaktuList')));
const KategoriWaktuAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/kategori-waktu/KategoriWaktuAdd')));
const KategoriWaktuEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/kategori-waktu/KategoriWaktuEdit')));
// Status Kehadiran
const StatusKehadiranList = Loadable(lazy(() => import('../views/apps/admin-sekolah/status-kehadiran/StatusKehadiranList')));
const StatusKehadiranAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/status-kehadiran/StatusKehadiranAdd')));
const StatusKehadiranEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/status-kehadiran/StatusKehadiranEdit')));
// Semester Ajaran
const SemesterAjaranList = Loadable(lazy(() => import('../views/apps/admin-sekolah/semester-ajaran/SemesterAjaranList')));
const SemesterAjaranAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/semester-ajaran/SemesterAjaranAdd')));
const SemesterAjaranEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/semester-ajaran/SemesterAjaranEdit')));
// Tahun Ajaran
const TahunAjaranList = Loadable(lazy(() => import('../views/apps/admin-sekolah/tahun-ajaran/TahunAjaranList')));
const TahunAjaranAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/tahun-ajaran/TahunAjaranAdd')));
const TahunAjaranEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/tahun-ajaran/TahunAjaranEdit')));
// Prestasi Siswa
const PrestasiSiswaList = Loadable(lazy(() => import('../views/apps/admin-sekolah/prestasi-siswa/PrestasiSiswaList')));
const PrestasiSiswaAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/prestasi-siswa/PrestasiSiswaAdd')));
const PrestasiSiswaEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/prestasi-siswa/PrestasiSiswaEdit')));
// Prestasi Institusi
const PrestasiMadrasahList = Loadable(lazy(() => import('../views/apps/admin-sekolah/prestasi-madrasah/PrestasiMadrasahList')));
const PrestasiMadrasahAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/prestasi-madrasah/PrestasiMadrasahAdd')));
const PrestasiMadrasahEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/prestasi-madrasah/PrestasiMadrasahEdit')));
// User Admin
const UserAdminList = Loadable(lazy(() => import('../views/apps/admin-sekolah/user-admin/UserAdminList')));
const UserAdminAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/user-admin/UserAdminAdd')));
// User Staf
const UserStafList = Loadable(lazy(() => import('../views/apps/admin-sekolah/user-staf/UserStafList')));
// User Siswa
const UserSiswaList = Loadable(lazy(() => import('../views/apps/admin-sekolah/user-siswa/UserSiswaList')));
// User Guru List
const UserGuruList = Loadable(lazy(() => import('../views/apps/admin-sekolah/user-guru/UserGuruList')));
// User Wali Siswa
const UserWaliSiswaList = Loadable(lazy(() => import('../views/apps/admin-sekolah/user-wali-siswa/UserWaliSiswaList')));
const SalinSasList = Loadable(lazy(() => import('../views/apps/admin-sekolah/salin-sas/SalinSasList')));
const PersonaPenugasanList = Loadable(lazy(() => import('../views/apps/admin-sekolah/persona-penugasan/PersonaPenugasanList')));
const PersonaPenugasanAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/persona-penugasan/PersonaPenugasanAdd')));
const AdminKantinList = Loadable(lazy(() => import('../views/apps/admin-sekolah/admin-kantin/AdminKantinList')));
const AdminKantinAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/admin-kantin/AdminKantinAdd')));
const AdminKantinEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/admin-kantin/AdminKantinEdit')));
// Kantin Cashless (Pengelolaan & Pengawasan Admin Sekolah)
const UnitKantinSekolahPage = Loadable(lazy(() => import('../views/apps/admin-sekolah/kantin/UnitKantinPage')));
const DompetSekolahPage = Loadable(lazy(() => import('../views/apps/admin-sekolah/kantin/DompetSekolahPage')));
const TransaksiSekolahPage = Loadable(lazy(() => import('../views/apps/admin-sekolah/kantin/TransaksiSekolahPage')));
const KeuanganSekolahPage = Loadable(lazy(() => import('../views/apps/admin-sekolah/kantin/KeuanganSekolahPage')));
// Download Data Siswa
const DownloadDataSiswaList = Loadable(lazy(() => import('../views/apps/admin-sekolah/download-data-siswa/DownloadDataSiswaList')));
const DownloadDataWaliSiswaList = Loadable(lazy(() => import('../views/apps/admin-sekolah/download-data-wali-siswa/DownloadDataWaliSiswaList')));
// Rekap Absensi 
const RekapAbsensiGlobalList = Loadable(lazy(() => import('../views/apps/admin-sekolah/rekap-absensi-global/RekapAbsensiGlobalList')));


// Penerimaan Peserta Didik Baru (PPDB)

// PPDB Overview
const PpdbOverviewDashboard = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-overview/PpdbOverviewDashboard')));

// PPDB Period
const PpdbPeriodList = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-period/PpdbPeriodList')));
const PpdbPeriodAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-period/PpdbPeriodAdd')));
const PpdbPeriodEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-period/PpdbPeriodEdit')));
const PpdbPeriodDetail = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-period/PpdbPeriodDetail')));

// PPDB Gelombang
const PpdbGelombangList = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-wave/PpdbWaveList')));
const PpdbGelombangAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-wave/PpdbWaveAdd')));
const PpdbGelombangEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-wave/PpdbWaveEdit')));
const PpdbGelombangDetail = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-wave/PpdbWaveDetail')));

// PPDB Jalur
const PpdbJalurList = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-track/PpdbTrackList')));
const PpdbJalurAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-track/PpdbTrackAdd')));
const PpdbJalurEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-track/PpdbTrackEdit')));

// PPDB Jalur Per Gelombang
const PpdbJalurGelombangList = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-wave-tracks/PpdbWaveTrackList')));
const PpdbJalurGelombangAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-wave-tracks/PpdbWaveTrackAdd')));
const PpdbJalurGelombangEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-wave-tracks/PpdbWaveTrackEdit')));

// PPDB Panitia
const PpdbPanitiaList = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-panitia/PpdbPanitiaList')));
const PpdbPanitiaAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-panitia/PpdbPanitiaAdd')));
const PpdbPanitiaEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-panitia/PpdbPanitiaEdit')));

// PPDB Pendaftar
const PpdbPendaftarList = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-pendaftar/PpdbPendaftarList')));
const PpdbPendaftarDetail = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-pendaftar/PpdbPendaftarDetail')));

// PPDB Berkas
const PpdbBerkasList = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-berkas/PpdbBerkasList')));
const PpdbBerkasVerify = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-berkas/PpdbBerkasVerify')));

// PPDB Tahapan
const PpdbTahapanList = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-tahapan/PpdbTahapanList')));
const PpdbTahapanAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-tahapan/PpdbTahapanAdd')));
const PpdbTahapanEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-tahapan/PpdbTahapanEdit')));

// PPDB Jadwal Tahapan
const PpdbJadwalTahapanList = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-jadwal-tahapan/PpdbJadwalTahapanList')));
const PpdbJadwalTahapanAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-jadwal-tahapan/PpdbJadwalTahapanAdd')));
const PpdbJadwalTahapanEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-jadwal-tahapan/PpdbJadwalTahapanEdit')));

// PPDB Komponen Test
const PpdbTestComponentList = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-test-component/PpdbTestComponentList')));
const PpdbTestComponentAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-test-component/PpdbTestComponentAdd')));
const PpdbTestComponentEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-test-component/PpdbTestComponentEdit')));

// PPDB Persyaratan Tes
const PpdbPersyaratanTesList = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-wave-track-requirement/PpdbWaveTrackRequirementList')));
const PpdbPersyaratanTesAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-wave-track-requirement/PpdbWaveTrackRequirementAdd')));
const PpdbPersyaratanTesEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-wave-track-requirement/PpdbWaveTrackRequirementEdit')));

// PPDB Sesi dan Jadwal Tes
const PpdbSesiJadwalList = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-sesi-jadwal/PpdbSesiJadwalList')));
const PpdbSesiJadwalAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-sesi-jadwal/PpdbSesiJadwalAdd')));
const PpdbSesiJadwalEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-sesi-jadwal/PpdbSesiJadwalEdit')));
const PpdbSesiJadwalDetail = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-sesi-jadwal/PpdbSesiJadwalDetail')));

// PPDB Ruangan
const PpdbRoomList = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-room/PpdbRoomList')));
const PpdbRoomAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-room/PpdbRoomAdd')));
const PpdbRoomEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-room/PpdbRoomEdit')));

// PPDB Ruangan Sesi Tes
const PpdbSesiRoomList = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-sesi-room/PpdbSesiRoomList')));
const PpdbSesiRoomAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-sesi-room/PpdbSesiRoomAdd')));
const PpdbSesiRoomEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-sesi-room/PpdbSesiRoomEdit')));

// PPDB Peserta Tes
const PpdbPesertaTesList = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-peserta-tes/PpdbPesertaTesList')));
const PpdbPesertaTesAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-peserta-tes/PpdbPesertaTesAdd')));

// PPDB Pengawas ruangan
const PpdbProctorList = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-proctor/PpdbProctorList')));
const PpdbProctorAdd = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-proctor/PpdbProctorAdd')));
const PpdbProctorEdit = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-proctor/PpdbProctorEdit')));

// PPDB Monitoring Nilai
const PpdbNilaiList = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-nilai/PpdbNilaiList')));
const PpdbNilaiDetail = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-nilai/PpdbNilaiDetail')));

// PPDB Input Nilai
const PpdbInputNilaiList = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-input-nilai/PpdbInputList')));
const PpdbInputNilaiDetail = Loadable(lazy(() => import('../views/apps/admin-sekolah/ppdb/ppdb-input-nilai/PpdbInputNilaiDetail')));

// DASHBOARD KEPALA JURUSAN
/* ****Dashboard Kepala Jurusan***** */
const DashboardKepalaJurusan = Loadable(lazy(() => import('../views/dashboard/KepalaJurusan')));

// SKKNI Unit
const SkkniUnitList = Loadable(lazy(() => import('../views/apps/kepala-jurusan/skkni-unit/SkkniUnitList')));
const SkkniUnitAdd = Loadable(lazy(() => import('../views/apps/kepala-jurusan/skkni-unit/SkkniUnitAdd')));
const SkkniUnitEdit = Loadable(lazy(() => import('../views/apps/kepala-jurusan/skkni-unit/SkkniUnitEdit')));
// Mitra Industri
const MitraIndustriList = Loadable(lazy(() => import('../views/apps/kepala-jurusan/mitra-industri/MitraIndustriList')));
const MitraIndustriAdd = Loadable(lazy(() => import('../views/apps/kepala-jurusan/mitra-industri/MitraIndustriAdd')));
const MitraIndustriEdit = Loadable(lazy(() => import('../views/apps/kepala-jurusan/mitra-industri/MitraIndustriEdit')));
// Mapel SKKNI Mapping
const MapelSkkniMappingList = Loadable(lazy(() => import('../views/apps/kepala-jurusan/mapel-skkni-mapping/MapelSkkniMappingList')));
// Konfigurasi Jurusan
const KonfigurasiJurusanList = Loadable(lazy(() => import('../views/apps/kepala-jurusan/konfigurasi-jurusan/KonfigurasiJurusan')));
// Penempatan PKL
const PenempatanPKL = Loadable(lazy(() => import('../views/apps/kepala-jurusan/penempatan-pkl/PenempatanPKL')));
// Roster PKL
const SiswaPKLList = Loadable(lazy(() => import('../views/apps/kepala-jurusan/siswa-pkl/SiswaPklList')));
// Riwayat PKL
const RiwayatPKLList = Loadable(lazy(() => import('../views/apps/kepala-jurusan/riwayat-pkl/RiwayatPklList')));
// Pembekalan PKL
// Fitur semu: hanya mengubah localStorage dan mengaku mengirim pemberitahuan. Rute dan modulnya hanya ada saat
// pengembangan; `import.meta.env.DEV` bernilai false di build produksi, jadi chunk-nya tidak ikut dan URL-nya jatuh ke 404.
const PembekalanPKL = import.meta.env.DEV
  ? Loadable(lazy(() => import('../views/apps/kepala-jurusan/pembekalan-pkl/PembekalanPKL')))
  : null;
// Profil Siswa
const ProfilSiswaList = Loadable(lazy(() => import('../views/apps/kepala-jurusan/profil-siswa/ProfilSiswaList')));
const ProfilSiswaDetail = Loadable(lazy(() => import('../views/apps/kepala-jurusan/profil-siswa/ProfilSiswaDetail')));


// DASHBOARD ADMIN MITRA INDUSTRI
/* ****Dashboard Admin Mitra Industri***** */
const DashboardAdminMitraIndustri = Loadable(lazy(() => import('../views/dashboard/AdminMitraIndustri')));


// DASHBOARD GURU SEKOLAH
/* ****Dashboard Guru Sekolah***** */
const DashboardGuruSekolah = Loadable(lazy(() => import('../views/dashboard/GuruSekolah')));
const GuruIsiAbsensi = Loadable(lazy(() => import('../views/apps/guru-sekolah/IsiAbsensiPage')));
const GuruRiwayatJurnal = Loadable(lazy(() => import('../views/apps/guru-sekolah/RiwayatJurnalPage')));
// Guru piket
const GuruPiket = Loadable(lazy(() => import('../views/apps/guru-sekolah/PiketPage')));
// Tugas, Penilaian, dan Nilai
const GuruTugas = Loadable(lazy(() => import('../views/apps/guru-sekolah/TugasPage')));
const GuruTugasForm = Loadable(lazy(() => import('../views/apps/guru-sekolah/TugasFormPage')));
const GuruTugasRincian = Loadable(lazy(() => import('../views/apps/guru-sekolah/TugasRincianPage')));
const GuruTugasNilai = Loadable(lazy(() => import('../views/apps/guru-sekolah/TugasNilaiPage')));
const GuruPenilaian = Loadable(lazy(() => import('../views/apps/guru-sekolah/PenilaianPage')));
const GuruPenilaianIsi = Loadable(lazy(() => import('../views/apps/guru-sekolah/PenilaianIsiPage')));
const GuruPenilaianBuat = Loadable(lazy(() => import('../views/apps/guru-sekolah/PenilaianBuatPage')));
const GuruNilai = Loadable(lazy(() => import('../views/apps/guru-sekolah/NilaiPage')));
const DashboardKepalaSekolah = Loadable(lazy(() => import('../views/dashboard/KepalaSekolah')));
// Dashboard kepala sekolah (DK-A)
const KepsekKehadiranMurid = Loadable(lazy(() => import('../views/apps/kepala-sekolah/KehadiranMuridPage')));
const KepsekSesiMengajar = Loadable(lazy(() => import('../views/apps/kepala-sekolah/SesiMengajarPage')));
const KepsekMuridPerluPerhatian = Loadable(lazy(() => import('../views/apps/kepala-sekolah/MuridPerluPerhatianPage')));
const KepsekKinerjaGuru = Loadable(lazy(() => import('../views/apps/kepala-sekolah/KinerjaGuruPage')));
const KepsekLaporanBulanan = Loadable(lazy(() => import('../views/apps/kepala-sekolah/LaporanBulananPage')));
const KepsekPmb = Loadable(lazy(() => import('../views/apps/kepala-sekolah/PmbPage')));
const KepsekBantuan = Loadable(lazy(() => import('../views/apps/kepala-sekolah/BantuanPage')));
const DashboardWakaKurikulum = Loadable(lazy(() => import('../views/dashboard/WakaKurikulum')));
const DashboardGuruBk = Loadable(lazy(() => import('../views/dashboard/GuruBk')));
// Guru BK
const PemetaanSiswaList = Loadable(lazy(() => import('../views/apps/guru-bk/pemetaan-siswa/PemetaanSiswaList')));
const PerluPerhatianBk = Loadable(lazy(() => import('../views/apps/guru-bk/perlu-perhatian/PerluPerhatianPage')));
const TimBkList = Loadable(lazy(() => import('../views/apps/guru-bk/tim-bk/TimBkList')));
const JurnalHarianPage = Loadable(lazy(() => import('../views/apps/guru-bk/jurnal/JurnalHarianPage')));
const JurnalAdd = Loadable(lazy(() => import('../views/apps/guru-bk/jurnal/JurnalAdd')));
const JurnalEdit = Loadable(lazy(() => import('../views/apps/guru-bk/jurnal/JurnalEdit')));
const RiwayatSiswaList = Loadable(lazy(() => import('../views/apps/guru-bk/riwayat/RiwayatSiswaList')));
const RiwayatSiswaDetail = Loadable(lazy(() => import('../views/apps/guru-bk/riwayat/RiwayatSiswaDetail')));
const PengaduanHalaman = Loadable(lazy(() => import('../views/apps/guru-bk/pengaduan/PengaduanHalaman')));
const JadwalKonselingPage = Loadable(lazy(() => import('../views/apps/guru-bk/jadwal/JadwalKonselingPage')));
const HalamanMurid = Loadable(lazy(() => import('../views/apps/guru-bk/murid/HalamanMurid')));
const DashboardAdminKantin = Loadable(lazy(() => import('../views/dashboard/AdminKantin')));
const MenuKantinPage = Loadable(lazy(() => import('../views/apps/admin-kantin/MenuKantinPage')));
const KasirPosPage = Loadable(lazy(() => import('../views/apps/admin-kantin/KasirPosPage')));
const DompetSiswaPage = Loadable(lazy(() => import('../views/apps/admin-kantin/DompetSiswaPage')));
const TransaksiKantinPage = Loadable(lazy(() => import('../views/apps/admin-kantin/TransaksiKantinPage')));
const PencairanKantinPage = Loadable(lazy(() => import('../views/apps/admin-kantin/PencairanKantinPage')));
const LadBeranda = Loadable(lazy(() => import('../views/apps/guru-lad/LadBeranda')));
const LadKelas = Loadable(lazy(() => import('../views/apps/guru-lad/LadKelas')));
const LadSiswa = Loadable(lazy(() => import('../views/apps/guru-lad/LadSiswa')));
const LadProfil = Loadable(lazy(() => import('../views/apps/guru-lad/LadProfil')));
// Perangkat Ajar (Guru)
const PerangkatAjarSaya = Loadable(lazy(() => import('../views/apps/guru-sekolah/perangkat-ajar/PerangkatAjarSaya')));
const ArsipGuru = Loadable(lazy(() => import('../views/apps/guru-sekolah/arsip/ArsipGuru')));
const GuruNotifikasi = Loadable(lazy(() => import('../views/apps/guru-sekolah/NotifikasiGuru')));

// DASHBOARD WAKA KURIKULUM
// Perangkat Ajar
const PerangkatAjarGuruList = Loadable(lazy(() => import('../views/apps/waka-kurikulum/perangkat-ajar/PerangkatAjarGuruList')));
const PerangkatAjarGuruDetail = Loadable(lazy(() => import('../views/apps/waka-kurikulum/perangkat-ajar/PerangkatAjarGuruDetail')));
const PermintaanBukaKunciList = Loadable(lazy(() => import('../views/apps/waka-kurikulum/perangkat-ajar/PermintaanBukaKunciList')));
const ValidasiPerangkatAjar = Loadable(lazy(() => import('../views/apps/waka-kurikulum/validasi/ValidasiPerangkatAjar')));
// Deadline Perangkat Ajar
const DeadlinePerangkatAjarList = Loadable(lazy(() => import('../views/apps/waka-kurikulum/deadline/DeadlinePerangkatAjarList')));
const DeadlinePerangkatAjarAdd = Loadable(lazy(() => import('../views/apps/waka-kurikulum/deadline/DeadlinePerangkatAjarAdd')));
const DeadlinePerangkatAjarEdit = Loadable(lazy(() => import('../views/apps/waka-kurikulum/deadline/DeadlinePerangkatAjarEdit')));
// Arsip Perangkat Ajar
const ArsipPerangkatAjarList = Loadable(lazy(() => import('../views/apps/waka-kurikulum/arsip/ArsipPerangkatAjarList')));

// Layar Admin Sekolah yang juga dibuka lewat portal Waka
const PortalWaka = Loadable(lazy(() => import('../apps/waka-kurikulum/akses/PortalWaka')));
const WakaSesiMengajar = Loadable(lazy(() => import('../views/apps/waka-kurikulum/sesi/SesiMengajarPage')));

// Authentication
const Login = Loadable(lazy(() => import('../views/authentication/auth/Login')));
// Halaman akun: semua peran yang sudah masuk
const GantiPassword = Loadable(lazy(() => import('../views/apps/akun/GantiPassword')));
const Activation = Loadable(lazy(() => import('../views/authentication/auth/Activation')));
const PrivacyPolicy = Loadable(lazy(() => import('../views/privacy-policy/PrivacyPolicy')));
const VerifikasiDokumen = Loadable(lazy(() => import('../views/verifikasi-dokumen/VerifikasiDokumen')));
const CariDokumen = Loadable(lazy(() => import('../views/verifikasi-dokumen/CariDokumen')));
const EdupayMuridPage = Loadable(lazy(() => import('../views/murid-edupay/EdupayMuridPage')));
const Error = Loadable(lazy(() => import('../views/authentication/Error')));
const Forbidden = Loadable(lazy(() => import('../views/authentication/Forbidden')));

// VD-W: fragmen `#kode=` pada /verifikasi/:nomor harus hilang dari URL SEBELUM BrowserRouter membaca lokasi (modul ini
// dievaluasi saat index.jsx mengimpornya, jauh sebelum render pertama). Lihat apps/verifikasi-dokumen/penangkapKode.js.
pasangPenangkapKode();
// Rencana pembekalan dummy dari versi sebelumnya dihapus dari peramban produksi (lihat sisaPembekalan.js).
if (!import.meta.env.DEV) bersihkanSisaPembekalan();

const Router = [
    ...landingRoutes,
    {
        path: '/',
        element: <BlankLayout />, 
        children: [
          { path: '/login', element: <Login /> },
          // Portal web E-Wallet Murid (EduPay): memakai autentikasi mobile siswa tanpa mengubah kebijakan login web utama.
          { path: '/edupay-murid', element: <EdupayMuridPage /> },
          // Alamat lama login orang tua: kini satu halaman login untuk semua peran.
          { path: '/wali/masuk', element: <Navigate to="/login" replace /> },
          { path: '/404', element: <Error /> },
          { path: '/privacy-policy', element: <PrivacyPolicy/> },
          { path: '/forbidden', element: <Forbidden /> },
          ...buatRuteAktivasi(<Activation />),
          // Halaman publik tanpa guard login: isian nomor di `/verifikasi`, hasil dan kode cek di `/verifikasi/:nomor`.
          { path: JALUR_CARI_VERIFIKASI, element: <CariDokumen /> },
          { path: JALUR_VERIFIKASI, element: <VerifikasiDokumen /> },
          { path: '*', element: <Navigate to="/404" /> },
        ],
    },
    {
        // Portal Orang Tua / Wali: layout sendiri (mobile-first), bukan FullLayout dengan sidebar.
        path: '/dashboard/wali',
        element: <ProtectedRoute allowedRoles={['wali siswa']} requirePortal="wali" />,
        children: [
            {
                element: <LayoutWali />,
                children: [
                    { path: '', element: <BerandaWali /> },
                    // Isian data anak menunggu backend (lihat ISI_DATA_ANAK_SIAP); selama itu rutenya kembali ke beranda.
                    { path: 'data-anak', element: ISI_DATA_ANAK_SIAP ? <DataAnakWali /> : <Navigate to={URL_WALI} replace /> },
                    { path: 'isi/:siswaId/:bagian', element: ISI_DATA_ANAK_SIAP ? <IsiDataWali /> : <Navigate to={URL_WALI} replace /> },
                    { path: 'kehadiran', element: <KehadiranWali /> },
                    { path: 'jadwal', element: <JadwalWali /> },
                    { path: 'tugas', element: <TugasWali /> },
                    { path: 'tugas/:id', element: <TugasDetailWali /> },
                    { path: 'nilai', element: <NilaiWali /> },
                    { path: 'izin', element: <IzinWali /> },
                    { path: 'izin/ajukan', element: <AjukanIzinWali /> },
                    { path: 'izin/:siswaId/:izinId', element: <IzinDetailWali /> },
                    { path: 'kantin', element: <KantinWali /> },
                    { path: 'prestasi', element: <PrestasiWali /> },
                    { path: 'prestasi/:id', element: <PrestasiDetailWali /> },
                    { path: 'ekskul', element: <EkskulWali /> },
                    { path: 'guru', element: <GuruStaffWali /> },
                    { path: 'notifikasi', element: <NotifikasiWali /> },
                    { path: 'pengumuman', element: <PengumumanWali /> },
                    { path: 'pengumuman/:id', element: <PengumumanDetailWali /> },
                    { path: 'profil', element: <ProfilWali /> },
                    { path: 'lainnya', element: <LainnyaWali /> },
                ],
            },
        ],
    },
    {
        path: '/',
        element: <FullLayout/>,
        children: [
            {
                // Tanpa allowedRoles: ProtectedRoute hanya memastikan sesi masih berlaku.
                path: 'akun',
                element: <ProtectedRoute />,
                children: [
                    { path: 'ganti-password', element: <GerbangGantiSandiAkun><GantiPassword /></GerbangGantiSandiAkun> },
                ]
            },
            {
                path: 'dashboard/admin-sekolah',
                element: <ProtectedRoute allowedRoles={['admin sekolah']}/>,
                children: [{
                  // Tema kaca untuk SEMUA halaman Admin Sekolah (dashboard dan seluruh fitur) dari satu titik.
                  element: <PanggungRute />,
                  children: [
                    { path: '', element: <DashboardAdminSekolah /> },
                    // Pengumuman sekolah
                    { path: 'pengumuman', element: <AdminSekolahPengumuman /> },
                    // Sesi mengajar
                    { path: 'sesi', element: <AdminSekolahSesi /> },
                    // Semua notifikasi (lonceng)
                    { path: 'notifikasi', element: <AdminSekolahNotifikasi /> },
                    // Identitas Sekolah
                    { path: 'identitas-sekolah', element: <IdentitasSekolah /> },
                    // Absensi Siswa
                    { path: 'absensi-siswa', element: <AbsensiList/> },
                    { path: 'absensi', element: <QrCodeScanView/> },
                    { path: 'absensi-siswa/tambah', element: <AbsensiAdd/> },
                    { path: 'absensi-siswa/edit/:id', element: <AbsensiEdit/> },
                    // Data Siswa
                    { path: 'siswa', element: <SiswaList/> },
                    { path: 'siswa/nonaktif', element: <MuridTidakDiSekolahList/> },
                    { path: 'siswa/edit/:id', element: <SiswaEdit/> },
                    { path: 'siswa/tambah', element: <SiswaAdd/> },
                    // Data Pegawai Guru
                    { path: 'pegawai/guru', element: <PegawaiGuruList /> },
                    { path: 'pegawai/guru/tambah-guru', element: <PegawaiGuruAdd /> },
                    { path: 'pegawai/guru/edit/:id', element: <PegawaiGuruEdit /> },
                    // Data Pegawai Staff
                    { path: 'pegawai/staf', element: <PegawaiStafList /> },
                    { path: 'pegawai/nonaktif', element: <PegawaiNonaktifList /> },
                    { path: 'pegawai/perlu-pengganti', element: <PerluPenggantiList /> },
                    { path: 'pegawai/staf/tambah-staf', element: <PegawaiStafAdd /> },
                    { path: 'pegawai/staf/edit/:id', element: <PegawaiStafEdit /> },
                    // Wali Kelas
                    { path: 'wali-kelas', element: <WaliKelasList/> },
                    { path: 'wali-kelas/tambah-wali-kelas', element: <WaliKelasAdd/> },
                    { path: 'wali-kelas/edit/:id', element: <WaliKelasEdit/> },
                    // Tingkat
                    { path: 'tingkat', element: <TingkatList/> },
                    { path: 'tingkat/tambah-tingkat', element: <TingkatAdd/> },
                    { path: 'tingkat/edit/:id', element: <TingkatEdit/> },
                    // Data Wali Siswa
                    { path: 'wali-siswa', element: <WaliSiswaList/> },
                    { path: 'wali-siswa/tambah', element: <WaliSiswaAdd/> },
                    { path: 'wali-siswa/edit/:id', element: <WaliSiswaEdit/> },
                    // Kategori Pegawai
                    { path: 'kategori-pegawai', element: <KategoriPegawaiList /> },
                    { path: 'kategori-pegawai/tambah-kategori', element: <KategoriPegawaiAdd /> },
                    { path: 'kategori-pegawai/edit/:id', element: <KategoriPegawaiEdit/> },
                    { path: 'kategori-pegawai/detail/:id', element: <KategoriPegawaiDetailList/> },
                    { path: 'kategori-pegawai/:id/tambah-sub-kategori', element: <KategoriPegawaiDetailAdd/> },
                    { path: 'kategori-pegawai/:id/edit-sub-kategori/:subKategoriId', element: <KategoriPegawaiDetailEdit/> },
                    // Perizinan Pegawai
                    { path: 'perizinan-pegawai', element: <PerizinanPegawaiList /> }, 
                    { path: 'perizinan-pegawai/edit/:id', element: <PerizinanPegawaiEdit /> }, 
                    // Perizinan Siswa
                    { path: 'perizinan-siswa', element: <PerizinanSiswaList /> }, 
                    { path: 'perizinan-siswa/edit/:id', element: <PerizinanSiswaEdit /> }, 
                    // WhatsApp
                    { path: 'whatsapp', element: <WhatsAppList/> },
                    // Template WhatsApp
                    { path: 'wa-template', element: <GerbangWhatsapp><WaTemplateList/></GerbangWhatsapp> },
                    { path: 'wa-template/tambah-wa-template', element: <GerbangWhatsapp><WaTemplateAdd/></GerbangWhatsapp> },
                    { path: 'wa-template/edit/:id', element: <GerbangWhatsapp><WaTemplateEdit/></GerbangWhatsapp> },
                    //Kategori Template
                    { path: 'kategori-template', element: <GerbangWhatsapp><KategoriTemplateList/></GerbangWhatsapp> },
                    { path: 'kategori-template/tambah-template', element: <GerbangWhatsapp><KategoriTemplateAdd/></GerbangWhatsapp> },
                    { path: 'kategori-template/edit/:id', element: <GerbangWhatsapp><KategoriTemplateEdit/></GerbangWhatsapp> },
                    // Notifikasi Template Mobile
                    { path: 'notifikasi-template', element: <NotifikasiTemplateList/> },
                    { path: 'notifikasi-template/tambah', element: <NotifikasiTemplateAdd/> },
                    { path: 'notifikasi-template/edit/:id', element: <NotifikasiTemplateEdit/> },
                    // Kelas
                    { path: 'kelas', element: <KelasList/> },
                    { path: 'kelas/detail/:id', element: <KelasDetail/> },
                    { path: 'kelas/tambah-kelas', element: <KelasAdd/> },
                    { path: 'kelas/edit/:id', element: <KelasEdit/> },
                    // Jurusan
                    {
                        path: 'jurusan',
                        element: <ProtectedRoute allowedRoles={['admin sekolah']} requireJurusanFiturAktif />,
                        children: [
                            { path: '', element: <JurusanList/> },
                            { path: 'tambah-jurusan', element: <JurusanAdd/> },
                            { path: 'edit/:id', element: <JurusanEdit/> },
                            { path: ':id/kepala-jurusan', element: <KepalaJurusanAdd/> },
                        ],
                    },
                    // Alumni
                    { path: 'alumni', element: <AlumniList/> },
                    { path: 'alumni/import', element: <AlumniImport/> },
                    // Mata Pelajaran
                    { path: 'mata-pelajaran', element: <MataPelajaranList/> },
                    { path: 'mata-pelajaran/tambah-mapel', element: <MataPelajaranAdd/> },
                    { path: 'mata-pelajaran/edit/:id', element: <MataPelajaranEdit/> },
                    { path: 'mata-pelajaran/detail/:id', element: <MataPelajaranDetail/> },
                    // Jadwal Mapel
                    { path: 'jadwal-mapel', element: <JadwalMapelList/> },
                    { path: 'jadwal-mapel/tambah-jadwal', element: <JadwalMapelAdd/> },
                    { path: 'jadwal-mapel/edit/:id', element: <JadwalMapelEdit/> },
                    // Jadwal Ekskul
                    { path: 'jadwal-ekskul', element: <JadwalEkskulList/> },
                    { path: 'jadwal-ekskul/tambah-jadwal', element: <JadwalEkskulAdd/> },
                    { path: 'jadwal-ekskul/edit/:id', element: <JadwalEkskulEdit/> },
                    // Guru Mapel
                    { path: 'guru-mapel', element: <GuruMapelList/> },
                    { path: 'guru-mapel/tambah-guru-mapel', element: <GuruMapelAdd/> },
                    { path: 'guru-mapel/edit/:id', element: <GuruMapelEdit/> },
                    // Beban Mengajar
                    { path: 'beban-mengajar', element: <AdminSekolahBebanMengajar /> },
                    { path: 'salin-sas', element: <SalinSasList /> },

                    // Guru piket
                    { path: 'guru-piket', element: <JadwalGuruPiketPage/> },
                    { path: 'guru-pengganti', element: <GuruPenggantiPage/> },
                    // Waktu
                    { path: 'waktu', element: <WaktuList/> },
                    { path: 'waktu/tambah-waktu', element: <WaktuAdd/> },
                    { path: 'waktu/edit/:id', element: <WaktuEdit/> },
                    // Kategori Waktu
                    { path: 'kategori-waktu', element: <KategoriWaktuList/> },
                    { path: 'kategori-waktu/tambah-kategori', element: <KategoriWaktuAdd/> },
                    { path: 'kategori-waktu/edit/:id', element: <KategoriWaktuEdit/> },
                    // Generate QR-Code
                    { path: 'generate-student-card', element: <QrCodeGenerateList/> },
                    // Ekskul Sekolah
                    { path: 'ekskul', element: <EkskulList/> },
                    { path: 'ekskul/tambah-ekskul', element: <EkskulAdd/> },
                    { path: 'ekskul/edit/:id', element: <EkskulEdit/> },
                    { path: 'ekskul/rekap', element: <RekapEkskul/> },
                    // Anggota Ekskul
                    { path: 'anggota-ekskul', element: <EkskulSiswaList/> },
                    { path: 'anggota-ekskul/detail/:id', element: <EkskulSiswaDetail/> },
                    // Pengaturan Jam
                    { path: 'pengaturan-jam', element: <PengaturanJamList/> }, 
                    { path: 'pengaturan-jam/edit/:id', element: <PengaturanJamEdit/> },   
                    // Status Kehadiran
                    { path: 'status-kehadiran', element: <StatusKehadiranList/> }, 
                    { path: 'status-kehadiran/tambah', element: <StatusKehadiranAdd/> }, 
                    { path: 'status-kehadiran/edit/:id', element: <StatusKehadiranEdit/> }, 
                    // Tahun Ajaran
                    { path: 'tahun-ajaran', element: <TahunAjaranList/> },
                    { path: 'tahun-ajaran/tambah', element: <TahunAjaranAdd/> },
                    { path: 'tahun-ajaran/edit/:id', element: <TahunAjaranEdit/> },
                    // Semester Ajaran 
                    { path: 'semester-ajaran', element: <SemesterAjaranList/> },
                    { path: 'semester-ajaran/tambah', element: <SemesterAjaranAdd/> },
                    { path: 'semester-ajaran/edit/:id', element: <SemesterAjaranEdit/> },
                    // Prestasi Siswa
                    { path: 'prestasi-siswa', element: <PrestasiSiswaList/> },
                    { path: 'prestasi-siswa/tambah-prestasi', element: <PrestasiSiswaAdd/> },
                    { path: 'prestasi-siswa/edit/:id', element: <PrestasiSiswaEdit/> },
                    // Prestasi Institusi
                    { path: 'prestasi-Institusi', element: <PrestasiMadrasahList/> },
                    { path: 'prestasi-Institusi/tambah-prestasi', element: <PrestasiMadrasahAdd/> },
                    { path: 'prestasi-Institusi/edit/:id', element: <PrestasiMadrasahEdit/> },
                    // Agenda Akademik
                    { path: 'agenda-akademik', element: <AgendaList/> },
                    { path: 'laporan-kalender', element: <AdminSekolahLaporanKalender /> },
                    { path: 'presensi-pegawai', element: <PengaturanPresensiPegawai/> },
                    // Tambah dan ubah hanya lewat dialog; tautan lama ke halaman form dialihkan ke daftar.
                    { path: 'agenda-akademik/tambah', element: <Navigate to="/dashboard/admin-sekolah/agenda-akademik" replace /> },
                    { path: 'agenda-akademik/edit/:id', element: <Navigate to="/dashboard/admin-sekolah/agenda-akademik" replace /> },
                    // Hari
                    { path: 'hari', element: <HariList/> },
                    { path: 'hari/tambah-hari', element: <HariAdd/> },
                    { path: 'hari/edit/:id', element: <HariEdit/> },
                    // User Admiin
                    { path: 'user-admin', element: <UserAdminList/> },
                    { path: 'user-admin/tambah', element: <UserAdminAdd/> },
                    { path: 'user-staf', element: <UserStafList/> },
                    // User Siswa
                    { path: 'user-siswa', element: <UserSiswaList/> },
                    // User Guru
                    { path: 'user-guru', element: <UserGuruList/> },
                    // User Wali Siswa
                    { path: 'user-wali-siswa', element: <UserWaliSiswaList/> },
                    { path: 'persona-penugasan', element: <PersonaPenugasanList/> },
                    { path: 'persona-penugasan/tambah', element: <PersonaPenugasanAdd/> },
                    { path: 'admin-kantin', element: <GerbangKantin jenis="riwayat"><AdminKantinList/></GerbangKantin> },
                    { path: 'admin-kantin/tambah', element: <GerbangKantin jenis="jual"><AdminKantinAdd/></GerbangKantin> },
                    { path: 'admin-kantin/edit/:id', element: <GerbangKantin jenis="riwayat"><AdminKantinEdit/></GerbangKantin> },
                    // Kantin Cashless Sekolah
                    { path: 'kantin', element: <GerbangKantin jenis="jual"><UnitKantinSekolahPage/></GerbangKantin> },
                    { path: 'kantin/dompet', element: <GerbangKantin jenis="jual"><DompetSekolahPage/></GerbangKantin> },
                    { path: 'kantin/transaksi', element: <GerbangKantin jenis="riwayat"><TransaksiSekolahPage/></GerbangKantin> },
                    { path: 'kantin/pencairan', element: <GerbangKantin jenis="riwayat"><KeuanganSekolahPage/></GerbangKantin> },
                     // Download
                     { path: 'download/data-siswa-kelas', element: <DownloadDataSiswaList/> },
                     { path: 'download/data-wali-siswa', element: <DownloadDataWaliSiswaList/> },
                    // Rekap Absensi
                    { path: 'rekap-absensi', element: <RekapAbsensiGlobalList/> }, 

                    // Penerimaan Peserta Didik Baru (PPDB)

                    // PPDB Period
                    { path: 'ppdb-overview', element: <PpdbOverviewDashboard/> }, 
                    { path: 'ppdb-period', element: <PpdbPeriodList/> }, 
                    { path: 'ppdb-period/tambah-period', element: <PpdbPeriodAdd/> }, 
                    { path: 'ppdb-period/edit/:id', element: <PpdbPeriodEdit/> }, 
                    { path: 'ppdb-period/detail/:id', element: <PpdbPeriodDetail/> }, 
                    // PPDB Gelombang
                    { path: 'ppdb-gelombang', element: <PpdbGelombangList/> },  
                    { path: 'ppdb-gelombang/tambah-gelombang', element: <PpdbGelombangAdd/> }, 
                    { path: 'ppdb-gelombang/edit/:id', element: <PpdbGelombangEdit/> },  
                    { path: 'ppdb-gelombang/detail/:id', element: <PpdbGelombangDetail/> },
                    // PPDB Jalur
                    { path: 'ppdb-jalur', element: <PpdbJalurList/> }, 
                    { path: 'ppdb-jalur/tambah-jalur', element: <PpdbJalurAdd/> },   
                    { path: 'ppdb-jalur/edit/:id', element: <PpdbJalurEdit/> },  
                    // PPDB Jalur Gelombang
                    { path: 'ppdb-jalur-gelombang', element: <PpdbJalurGelombangList/> },
                    { path: 'ppdb-jalur-gelombang/tambah-jalur-gelombang', element: <PpdbJalurGelombangAdd/> }, 
                    { path: 'ppdb-jalur-gelombang/edit/:id', element: <PpdbJalurGelombangEdit/> },
                    // PPDB Panitia
                    { path: 'ppdb-panitia', element: <PpdbPanitiaList/> },
                    { path: 'ppdb-panitia/tambah', element: <PpdbPanitiaAdd/> },
                    {path: 'ppdb-panitia/edit/:id', element: <PpdbPanitiaEdit/> },
                    // PPDB Pendaftar
                    { path: 'ppdb-pendaftar', element: <PpdbPendaftarList/> },
                    { path: 'ppdb-pendaftar/detail/:id', element: <PpdbPendaftarDetail/> },
                    // PPDB Berkas
                    { path: 'ppdb-berkas', element: <PpdbBerkasList/> },
                    { path: 'ppdb-berkas/verifikasi/:id', element: <PpdbBerkasVerify/> },
                    // PPDB Tahapan
                    { path: 'ppdb-tahapan', element: <PpdbTahapanList/> },
                    { path: 'ppdb-tahapan/tambah', element: <PpdbTahapanAdd/> },
                    { path: 'ppdb-tahapan/edit/:id', element: <PpdbTahapanEdit/> },
                    // PPDB Jadwal Tahapan
                    { path: 'ppdb-jadwal-tahapan', element: <PpdbJadwalTahapanList/> },
                    { path: 'ppdb-jadwal-tahapan/tambah', element: <PpdbJadwalTahapanAdd/> },
                    { path: 'ppdb-jadwal-tahapan/edit/:id', element: <PpdbJadwalTahapanEdit/> },
                    // PPDB Komponen Tes
                    { path: 'ppdb-test-component', element: <PpdbTestComponentList/> },
                    { path: 'ppdb-test-component/tambah', element: <PpdbTestComponentAdd/> },
                    { path: 'ppdb-test-component/edit/:id', element: <PpdbTestComponentEdit/> },
                    // PPDB Persyaratan Tes
                    { path: 'ppdb-persyaratan-tes', element: <PpdbPersyaratanTesList/> },
                    { path: 'ppdb-persyaratan-tes/tambah', element: <PpdbPersyaratanTesAdd/> },
                    { path: 'ppdb-persyaratan-tes/edit/:id', element: <PpdbPersyaratanTesEdit/> },
                    // PPDB Sesi Jadwal
                    { path: 'ppdb-sesi-jadwal', element: <PpdbSesiJadwalList/> },
                    { path: 'ppdb-sesi-jadwal/tambah', element: <PpdbSesiJadwalAdd/> },
                    { path: 'ppdb-sesi-jadwal/edit/:id', element: <PpdbSesiJadwalEdit/> },
                    { path: 'ppdb-sesi-jadwal/detail/:id', element: <PpdbSesiJadwalDetail/> },
                    // PPDB Ruangan
                    { path: 'ppdb-room', element: <PpdbRoomList/> },
                    { path: 'ppdb-room/tambah', element: <PpdbRoomAdd/> },
                    { path: 'ppdb-room/edit/:id', element: <PpdbRoomEdit/> },
                    // PPDB Sesi Ruangan Tes
                    { path: 'ppdb-sesi-room', element: <PpdbSesiRoomList/> },
                    { path: 'ppdb-sesi-room/tambah', element: <PpdbSesiRoomAdd/> },
                    { path: 'ppdb-sesi-room/edit/:id', element: <PpdbSesiRoomEdit/> },
                    // PPDB Peserta Tes
                    { path: 'ppdb-peserta-tes', element: <PpdbPesertaTesList/> },
                    { path: 'ppdb-peserta-tes/tambah', element: <PpdbPesertaTesAdd/> },
                    // PPDB Pengawas Ruangan
                    { path: 'ppdb-proctors', element: <PpdbProctorList/> },
                    { path: 'ppdb-proctors/tambah', element: <PpdbProctorAdd/> },
                    { path: 'ppdb-proctors/edit/:id', element: <PpdbProctorEdit/> },
                    // PPDB Monitoring Nilai
                    { path: 'ppdb-nilai', element: <PpdbNilaiList/> },
                    { path: 'ppdb-nilai/detail/:id', element: <PpdbNilaiDetail/> },
                    // PPDB Input Nilai
                    { path: 'ppdb-input-nilai', element: <PpdbInputNilaiList/> },
                    { path: 'ppdb-input-nilai/detail/:participant_id', element: <PpdbInputNilaiDetail/> },
                
                ]}]
            },
            {
                path: 'dashboard/super-admin',
                element: <ProtectedRoute allowedRoles={['super admin']}/>,
                children: [
                    { path: '', element: <DashboardSuperAdmin /> },
                    // Pendaftaran Sekolah
                    { path: 'pendaftaran-sekolah', element: <PendaftaranSekolahList /> },
                    { path: 'pendaftaran-sekolah/tambah', element: <PendaftaranSekolahAdd /> },
                    { path: 'pendaftaran-sekolah/edit/:id', element: <PendaftaranSekolahEdit /> },
                    // Admin Sekolah
                    { path: 'manajemen-sekolah/admin-sekolah', element: <AdminSekolahList /> },
                    { path: 'manajemen-sekolah/tambah-admin/:sekolah_id', element: <AdminSekolahAdd /> },
                    // Fitur Tambahan Sekolah
                    { path: 'fitur-tambahan', element: <FiturTambahanSekolahList /> },
                    { path: 'fitur-tambahan/edit/:id', element: <FiturTambahanSekolahEdit /> },
                    // Guru Mandiri
                    { path: 'guru-mandiri', element: <GuruMandiriList /> },
                    { path: 'guru-mandiri/tambah', element: <GuruMandiriAdd /> },
                    // Libur Nasional
                    { path: 'libur-nasional', element: <LiburNasionalList /> },
                    // Tambah dan ubah hanya lewat dialog; tautan lama ke halaman form dialihkan ke daftar.
                    { path: 'libur-nasional/tambah', element: <Navigate to="/dashboard/super-admin/libur-nasional" replace /> },
                    { path: 'libur-nasional/tempel', element: <LiburNasionalTempel /> },
                    { path: 'libur-nasional/edit/:id', element: <Navigate to="/dashboard/super-admin/libur-nasional" replace /> },
                    // Versi Aplikasi Mobile
                    { path: 'versi-aplikasi', element: <VersiAplikasi /> },
                    // Persetujuan Keuangan Kantin EduPay
                    { path: 'kantin-persetujuan', element: <PersetujuanKantinSuperAdmin /> },
                ]
        
              },
            {
                path: 'dashboard/kepala-jurusan',
                element: <ProtectedRoute allowedRoles={['pegawai']} requirePortal="kepala-jurusan" />,
                children: [
                    { path: '', element: <DashboardKepalaJurusan /> },
                    // SKKNI Unit
                    { path: 'skkni-unit', element: <SkkniUnitList/> },
                    { path: 'skkni-unit/tambah', element: <SkkniUnitAdd/> },
                    { path: 'skkni-unit/edit/:id', element: <SkkniUnitEdit/> },
                    // Mitra Industri
                    { path: 'mitra-industri', element: <MitraIndustriList/> },
                    { path: 'mitra-industri/tambah', element: <MitraIndustriAdd/> },
                    { path: 'mitra-industri/edit/:id', element: <MitraIndustriEdit/> },
                    // Mapel SKKNI Mapping
                    { path: 'mapel-skkni-mapping', element: <MapelSkkniMappingList/> },
                    // Konfigurasi Jurusan
                    { path: 'konfigurasi-jurusan', element: <KonfigurasiJurusanList/> },
                    // Penempatan PKL
                    { path: 'penempatan-pkl', element: <PenempatanPKL/> },
                    // Roster PKL
                    { path: 'siswa-pkl', element: <SiswaPKLList/> },
                    // Riwayat PKL
                    { path: 'riwayat-pkl', element: <RiwayatPKLList/> },
                    // Pembekalan PKL: hanya saat pengembangan (lihat komentar impor di atas)
                    ...(import.meta.env.DEV ? [{ path: 'pembekalan-pkl', element: <PembekalanPKL/> }] : []),
                    // Profil Siswa
                    { path: 'profil-siswa', element: <ProfilSiswaList/> },
                    { path: 'profil-siswa/detail/:siswaId', element: <ProfilSiswaDetail/> }
                ]
            },
            {
                path: 'dashboard/admin-mitra-industri',
                element: <ProtectedRoute allowedRoles={['admin mitra industri']} />,
                children: [
                    { path: '', element: <DashboardAdminMitraIndustri /> },
                ]
            },
             {
                path: 'dashboard/guru-sekolah',
                element: <ProtectedRoute allowedRoles={['pegawai']} requirePortal="guru" />,
                children: [
                    { path: '', element: <DashboardGuruSekolah /> },
                    // Perangkat Ajar
                    { path: 'perangkat-ajar', element: <PerangkatAjarSaya/> },
                    { path: 'laporan-kalender', element: <GuruLaporanKalender /> },
                    { path: 'pengumuman', element: <GuruPengumuman /> },
                    { path: 'pengumuman/:id', element: <GuruPengumumanDetail /> },
                    // Arsip
                    { path: 'arsip', element: <ArsipGuru/> },
                    { path: 'notifikasi', element: <GuruNotifikasi /> },
                    { path: 'isi-absensi', element: <GuruIsiAbsensi/> },
                    { path: 'riwayat-jurnal', element: <GuruRiwayatJurnal/> },
                    // Guru piket: isinya ditentukan status dari server.
                    { path: 'piket', element: <GuruPiket /> },
                    // Tugas, Penilaian, dan Nilai
                    { path: 'tugas', element: <GuruTugas /> },
                    { path: 'tugas/form', element: <GuruTugasForm /> },
                    { path: 'tugas/rincian', element: <GuruTugasRincian /> },
                    { path: 'tugas/nilai', element: <GuruTugasNilai /> },
                    { path: 'penilaian', element: <GuruPenilaian /> },
                    { path: 'penilaian/isi', element: <GuruPenilaianIsi /> },
                    { path: 'penilaian/buat', element: <GuruPenilaianBuat /> },
                    { path: 'nilai', element: <GuruNilai /> },
                ]
            },
            {
                // LAD: akses akhir diputuskan server (fitur sekolah + guru terdaftar); halaman menangani 403.
                path: 'dashboard/guru-lad',
                element: <ProtectedRoute allowedRoles={PERAN_GURU_LAD} />,
                children: [
                  {
                    element: <GerbangMasukLad />,
                    children: [
                    { path: '', element: <LadBeranda /> },
                    { path: 'kelas/:kelasId', element: <LadKelas /> },
                    { path: 'kelas/:kelasId/siswa/:siswaId', element: <LadSiswa /> },
                    { path: 'profil', element: <LadProfil /> },
                    ],
                  },
                ]
            },
            {
                // Portal yang hanya berisi Arsip (28.11.1). Halamannya sama dengan Arsip pada portal guru.
                path: 'dashboard/guru-arsip',
                element: <ProtectedRoute allowedRoles={['pegawai']} requirePortal="guru-arsip" />,
                children: [
                    { path: '', element: <ArsipGuru/> },
                    { path: 'notifikasi', element: <GuruNotifikasi /> },
                ]
            },
            {
                path: 'dashboard/kepala-sekolah',
                element: <ProtectedRoute allowedRoles={['pegawai']} requirePortal="kepala-sekolah" />,
                children: [
                    { path: '', element: <DashboardKepalaSekolah /> },
                    { path: 'kehadiran-murid', element: <KepsekKehadiranMurid /> },
                    { path: 'sesi', element: <KepsekSesiMengajar /> },
                    { path: 'murid-perlu-perhatian', element: <KepsekMuridPerluPerhatian /> },
                    { path: 'kinerja-guru', element: <KepsekKinerjaGuru /> },
                    { path: 'kehadiran-pegawai', element: <GerbangFiturPresensi portalAsal="kepala-sekolah"><KehadiranPegawai /></GerbangFiturPresensi> },
                    { path: 'laporan-bulanan', element: <KepsekLaporanBulanan /> },
                    { path: 'laporan-kalender', element: <KepsekLaporanKalender /> },
                    { path: 'pmb', element: <KepsekPmb /> },
                    { path: 'bantuan', element: <KepsekBantuan /> },
                    { path: 'notifikasi', element: <GuruNotifikasi /> },
                ]
            },
            {
                path: 'dashboard/presensi-pegawai',
                // Urutan pagar: (1) autentikasi dan peran, (2) gerbang fitur, (3) persona presensi, (4) halaman. Gerbang fitur
                // berdiri SEBELUM pagar persona: guru berpersona ganda yang persona presensinya hilang bersama fitur melihat
                // panel fitur mati, bukan dialihkan diam-diam ke portal guru. Persona tetap diperiksa sebelum halaman dipasang.
                element: <ProtectedRoute allowedRoles={['pegawai']} />,
                children: [
                    {
                        element: <GerbangFiturPresensi portalAsal="presensi-pegawai" />,
                        children: [
                            {
                                element: <ProtectedRoute allowedRoles={['pegawai']} requirePortal="presensi-pegawai" />,
                                children: [
                                    // Satu halaman "Presensi" untuk kedua alamat (tautan lama tetap bekerja), di semua kerangka.
                                    { path: '', element: <PresensiGuru /> },
                                    { path: 'riwayat', element: <PresensiGuru /> },
                                    { path: 'unduh', element: <UnduhPresensi /> },
                                ],
                            },
                        ],
                    },
                ]
            },
            {
                path: 'dashboard/waka-kurikulum',
                element: <ProtectedRoute allowedRoles={['pegawai']} requirePortal="waka-kurikulum" />,
                children: [
                    { path: '', element: <DashboardWakaKurikulum /> },
                    // Perangkat Ajar
                    { path: 'perangkat-ajar', element: <PerangkatAjarGuruList/> },
                    { path: 'perangkat-ajar/guru/:guruId', element: <PerangkatAjarGuruDetail/> },
                    // Permintaan buka kunci dari guru (K11)
                    { path: 'perangkat-ajar/permintaan-buka-kunci', element: <PermintaanBukaKunciList/> },
                    // Validasi dibuka di tab baru (pratinjau PDF besar)
                    { path: 'perangkat-ajar/guru/:guruId/validasi/:dokumenId', element: <ValidasiPerangkatAjar/> },
                    // Deadline Perangkat Ajar
                    { path: 'deadline', element: <DeadlinePerangkatAjarList/> },
                    { path: 'deadline/tambah', element: <DeadlinePerangkatAjarAdd/> },
                    { path: 'deadline/edit/:id', element: <DeadlinePerangkatAjarEdit/> },
                    // Arsip Perangkat Ajar
                    { path: 'arsip', element: <ArsipPerangkatAjarList/> },
                    { path: 'laporan-kalender', element: <WakaLaporanKalender /> },
                    { path: 'beban-mengajar', element: <WakaBebanMengajar /> },
                    { path: 'cakupan-tp', element: <WakaCakupanTp /> },
                    { path: 'notifikasi', element: <GuruNotifikasi /> },
                    // Layar Admin Sekolah yang juga dipakai Waka: komponen yang sama, tanpa salinan. Akses per layar ada di
                    // portals/aksesLayar.js; hanya layar yang sudah dibuka di sana yang punya rute.
                    {
                        element: <PortalWaka />,
                        children: [
                            ...ruteLayarWaka([
                                { path: 'jadwal-mapel', element: <JadwalMapelList/> },
                                { path: 'jadwal-mapel/tambah-jadwal', element: <JadwalMapelAdd/> },
                                { path: 'jadwal-mapel/edit/:id', element: <JadwalMapelEdit/> },
                                { path: 'guru-mapel', element: <GuruMapelList/> },
                                { path: 'guru-mapel/tambah-guru-mapel', element: <GuruMapelAdd/> },
                                { path: 'guru-mapel/edit/:id', element: <GuruMapelEdit/> },
                                { path: 'mata-pelajaran', element: <MataPelajaranList/> },
                                { path: 'mata-pelajaran/tambah-mapel', element: <MataPelajaranAdd/> },
                                { path: 'mata-pelajaran/edit/:id', element: <MataPelajaranEdit/> },
                                { path: 'mata-pelajaran/detail/:id', element: <MataPelajaranDetail/> },
                                { path: 'waktu', element: <WaktuList/> },
                                { path: 'waktu/tambah-waktu', element: <WaktuAdd/> },
                                { path: 'waktu/edit/:id', element: <WaktuEdit/> },
                                { path: 'agenda-akademik', element: <AgendaList/> },
                                { path: 'guru-piket', element: <JadwalGuruPiketPage/> },
                                { path: 'guru-pengganti', element: <GuruPenggantiPage/> },
                                // Baca saja
                                { path: 'sesi', element: <WakaSesiMengajar /> },
                                { path: 'kelas', element: <KelasList/> },
                                { path: 'tingkat', element: <TingkatList/> },
                                { path: 'wali-kelas', element: <WaliKelasList/> },
                                { path: 'hari', element: <HariList/> },
                                { path: 'kategori-waktu', element: <KategoriWaktuList/> },
                                { path: 'tahun-ajaran', element: <TahunAjaranList/> },
                                // Menu Semester menyatu dengan Tahun Ajaran; alamat lama diarahkan ke sana.
                                { path: 'semester-ajaran', element: <Navigate to="/dashboard/waka-kurikulum/tahun-ajaran" replace /> },
                                { path: 'perizinan-pegawai', element: <PerizinanPegawaiList/> },
                            ]),
                            ...ruteLayarWaka([{
                                path: 'jurusan',
                                element: <ProtectedRoute allowedRoles={['pegawai']} requirePortal="waka-kurikulum" requireJurusanFiturAktif />,
                                children: [{ path: '', element: <JurusanList/> }],
                            }]),
                        ],
                    },
                ]
            },
            {
                path: 'dashboard/guru-bk',
                element: <ProtectedRoute allowedRoles={['pegawai']} requirePortal="guru-bk" />,
                children: [
                  // Kotak masuk pegawai, bukan data BK: tidak di belakang gerbang Tim BK.
                  { path: 'notifikasi', element: <GuruNotifikasi /> },
                  {
                    // Bukan anggota Tim BK / akun BK nonaktif: tampilkan pesan, jangan muat halaman.
                    element: <GerbangKonteksBk />,
                    children: [
                    { path: '', element: <DashboardGuruBk /> },
                    // Pemetaan Siswa
                    { path: 'pemetaan-siswa', element: <PemetaanSiswaList/> },
                    { path: 'perlu-perhatian', element: <PerluPerhatianBk/> },
                    // Tim BK
                    { path: 'tim-bk', element: <TimBkList/> },
                    // Jurnal Harian Penanganan
                    { path: 'jurnal', element: <JurnalHarianPage/> },
                    { path: 'jurnal/tambah', element: <JurnalAdd/> },
                    { path: 'jurnal/edit/:id', element: <JurnalEdit/> },
                    // Halaman satu murid: profil pemetaan + riwayat penanganan
                    { path: 'murid/:siswaId', element: <HalamanMurid/> },
                    // Riwayat Permasalahan Siswa
                    { path: 'riwayat-siswa', element: <RiwayatSiswaList/> },
                    { path: 'riwayat-siswa/:siswaId', element: <RiwayatSiswaDetail/> },
                    // Pengaduan Anonim
                    { path: 'pengaduan', element: <PengaduanHalaman/> },
                    { path: 'pengaduan/:id', element: <PengaduanHalaman/> },
                    // Jadwal Konseling
                    { path: 'jadwal', element: <JadwalKonselingPage/> },
                    ],
                  },
                ]
            },
            {
                path: 'dashboard/admin-kantin',
                element: <ProtectedRoute allowedRoles={['admin kantin']} requirePortal="admin-kantin" />,
                children: [
                  {
                    element: <GerbangKonteksKantin />,
                    children: [
                      { path: '', element: <GerbangKantin jenis="jual"><DashboardAdminKantin /></GerbangKantin> },
                      { path: 'kasir', element: <GerbangKantin jenis="jual"><KasirPosPage /></GerbangKantin> },
                      { path: 'menu', element: <GerbangKantin jenis="jual"><MenuKantinPage /></GerbangKantin> },
                      { path: 'dompet', element: <GerbangKantin jenis="jual"><DompetSiswaPage /></GerbangKantin> },
                      { path: 'transaksi', element: <TransaksiKantinPage /> },
                      { path: 'pencairan', element: <PencairanKantinPage /> },
                    ],
                  },
                ]
            },
        ]
    }
];

export default Router;