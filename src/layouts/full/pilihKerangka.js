// Kerangka mana yang dipakai sebuah alamat untuk akun ini. Satu sumber untuk FullLayout (yang memasang kerangkanya) dan
// WadahPresensi (yang perlu tahu apakah halaman presensi berada di kerangka lama).
import {
  pakaiKerangkaAdmin, pakaiKerangkaGuru, pakaiKerangkaKepsek, pakaiKerangkaPresensi, pakaiKerangkaWaka,
} from '../../theme/admin/rute.js';
import { berkerangkaGuru, canAccessPortal, hanyaPortalPresensi } from '../../portals/registry.js';

/** 'admin', 'waka', 'kepsek', 'guru', 'presensi', atau null (kerangka lama). */
export default function pilihKerangka(jalur, user) {
  if (pakaiKerangkaAdmin(jalur, user?.role)) return 'admin';
  if (pakaiKerangkaWaka(jalur, canAccessPortal(user, 'waka-kurikulum'))) return 'waka';
  // Portal guru sekolah atau portal yang hanya berisi Arsip.
  const bolehGuru = berkerangkaGuru(user);
  if (pakaiKerangkaKepsek(jalur, canAccessPortal(user, 'kepala-sekolah'), bolehGuru)) return 'kepsek';
  if (pakaiKerangkaGuru(jalur, bolehGuru)) return 'guru';
  // Akun yang hanya mengisi presensi pegawai: tampilan kerangka yang sama dengan menunya sendiri, di portalnya saja.
  return pakaiKerangkaPresensi(jalur, hanyaPortalPresensi(user)) ? 'presensi' : null;
}
