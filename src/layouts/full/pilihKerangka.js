// Kerangka mana yang dipakai sebuah alamat untuk akun ini, dibaca FullLayout (yang memasang kerangkanya).
import {
  pakaiIsiDesainPresensi, pakaiKerangkaAdmin, pakaiKerangkaBk, pakaiKerangkaGuru, pakaiKerangkaKepsek, pakaiKerangkaPresensi,
  pakaiKerangkaWaka,
} from '../../theme/admin/rute.js';
import { berkerangkaGuru, canAccessPortal, hanyaPortalPresensi } from '../../portals/registry.js';

/** 'admin', 'waka', 'bk', 'kepsek', 'guru', 'presensi', 'pegawai', atau null (kerangka lama). */
export default function pilihKerangka(jalur, user) {
  if (pakaiKerangkaAdmin(jalur, user?.role)) return 'admin';
  if (pakaiKerangkaWaka(jalur, canAccessPortal(user, 'waka-kurikulum'))) return 'waka';
  if (pakaiKerangkaBk(jalur, canAccessPortal(user, 'guru-bk'))) return 'bk';
  // Portal guru sekolah atau portal yang hanya berisi Arsip.
  const bolehGuru = berkerangkaGuru(user);
  if (pakaiKerangkaKepsek(jalur, canAccessPortal(user, 'kepala-sekolah'), bolehGuru)) return 'kepsek';
  if (pakaiKerangkaGuru(jalur, bolehGuru)) return 'guru';
  // Akun yang hanya mengisi presensi pegawai: tampilan kerangka yang sama dengan menunya sendiri, di portalnya saja.
  if (pakaiKerangkaPresensi(jalur, hanyaPortalPresensi(user))) return 'presensi';
  // Halaman Presensi dan Unduh tidak pernah di kerangka lama: pegawai lain memakai kerangka Waka, lalu BK, lalu kerangka
  // pegawai (mis. kepala jurusan atau guru LAD saja). Peran lain dialihkan penjaga rute.
  if (user?.role !== 'pegawai' || !pakaiIsiDesainPresensi(jalur)) return null;
  if (canAccessPortal(user, 'waka-kurikulum')) return 'waka';
  return canAccessPortal(user, 'guru-bk') ? 'bk' : 'pegawai';
}
