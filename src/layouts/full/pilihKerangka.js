// Kerangka mana yang dipakai sebuah alamat untuk akun ini, dibaca FullLayout (yang memasang kerangkanya).
import {
  pakaiIsiDesainPresensi, pakaiKerangkaAdmin, pakaiKerangkaBk, pakaiKerangkaGuru, pakaiKerangkaKantin, pakaiKerangkaKepsek,
  pakaiKerangkaPresensi, pakaiKerangkaWaka, pakaiKerangkaBersama,
} from '../../theme/admin/rute.js';
import { berkerangkaGuru, canAccessPortal, hanyaPortalPresensi } from '../../portals/registry.js';

/**
 * Kerangka milik akun untuk halaman bersama (Analitik Pembelajaran, Kepala Jurusan, ganti sandi), menurut urutan prioritas.
 * null: akun tanpa portal berkerangka baru (mis. kepala jurusan atau Analitik Pembelajaran saja, guru mandiri).
 */
const kerangkaMilik = (user) => {
  if (canAccessPortal(user, 'kepala-sekolah')) return 'kepsek';
  if (canAccessPortal(user, 'waka-kurikulum')) return 'waka';
  if (canAccessPortal(user, 'guru-bk')) return 'bk';
  if (berkerangkaGuru(user)) return 'guru';
  return hanyaPortalPresensi(user) ? 'presensi' : null;
};

/** 'admin', 'kantin', 'waka', 'bk', 'kepsek', 'guru', 'presensi', 'pegawai', atau null (kerangka lama). */
export default function pilihKerangka(jalur, user) {
  if (pakaiKerangkaAdmin(jalur, user?.role)) return 'admin';
  if (pakaiKerangkaKantin(jalur, user?.role)) return 'kantin';
  if (pakaiKerangkaWaka(jalur, canAccessPortal(user, 'waka-kurikulum'))) return 'waka';
  if (pakaiKerangkaBk(jalur, canAccessPortal(user, 'guru-bk'))) return 'bk';
  // Portal guru sekolah atau portal yang hanya berisi Arsip.
  const bolehGuru = berkerangkaGuru(user);
  if (pakaiKerangkaKepsek(jalur, canAccessPortal(user, 'kepala-sekolah'), bolehGuru)) return 'kepsek';
  if (pakaiKerangkaGuru(jalur, bolehGuru)) return 'guru';
  // Akun yang hanya mengisi presensi pegawai: tampilan kerangka yang sama dengan menunya sendiri.
  if (pakaiKerangkaPresensi(jalur, hanyaPortalPresensi(user))) return 'presensi';
  // Sesudah kepala sekolah dan guru, yang di Analitik Pembelajaran sudah diputuskan di atas.
  if (pakaiKerangkaBersama(jalur)) return kerangkaMilik(user);
  // Halaman Presensi dan Unduh tidak pernah di kerangka lama: pegawai lain memakai kerangka Waka, lalu BK, lalu kerangka
  // pegawai (mis. kepala jurusan atau guru LAD saja). Peran lain dialihkan penjaga rute.
  if (user?.role !== 'pegawai' || !pakaiIsiDesainPresensi(jalur)) return null;
  if (canAccessPortal(user, 'waka-kurikulum')) return 'waka';
  return canAccessPortal(user, 'guru-bk') ? 'bk' : 'pegawai';
}
