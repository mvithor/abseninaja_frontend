// Konteks BK untuk kerangka (angka menu dan pencarian). Kuncinya sama dengan GerbangKonteksBk, jadi tanpa permintaan tambahan.
// Kerangka terpasang sebelum ProtectedRoute: token kedaluwarsa dan sesi presensi terbatas tidak boleh memicu permintaan, dan
// BK nonaktif tidak boleh memanggil rute BK lain.
import { useSelector } from 'react-redux';
import { useKonteksBk } from 'src/components/pemetaan-siswa/useKonteksBk';
import { sesiPresensiSaja } from 'src/apps/presensi-pegawai/sesiPresensi';
import isTokenExpired from 'src/utils/isTokenExpired';

export default function useKonteksKerangkaBk() {
  const token = useSelector((state) => state.user.accessToken);
  const boleh = Boolean(token) && !isTokenExpired(token) && !sesiPresensiSaja(token);
  const { data: konteks } = useKonteksBk({ aktif: boleh });
  return { konteks: boleh ? konteks : undefined, aktif: boleh && Boolean(konteks?.aktif) };
}
