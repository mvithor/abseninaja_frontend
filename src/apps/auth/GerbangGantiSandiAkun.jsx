import PropTypes from 'prop-types';
import { Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { sesiPresensiSaja } from 'src/apps/presensi-pegawai/sesiPresensi';
import { INFO_SANDI_PRESENSI_SAJA, JALUR_PORTAL_PRESENSI } from 'src/apps/presensi-pegawai/gerbangPresensi';

/**
 * Rute akun /akun/ganti-password: sesi presensi terbatas (`aksesPresensiWeb: "SAJA"`) pasti ditolak 403
 * SESI_PRESENSI_SAJA oleh server, jadi formulir tidak dipasang dan pengguna dialihkan (`replace`, tanpa menambah riwayat)
 * ke portal presensi. Penjelasannya ditampilkan di tujuan (state rute `info`), bukan di halaman yang ditinggalkan. Portal
 * presensi tidak menautkan kembali ke rute ini (menu profil menyembunyikan tautannya untuk sesi ini), jadi tidak ada loop.
 * Sesi lain melihat formulir apa adanya.
 */
export default function GerbangGantiSandiAkun({ children }) {
  const accessToken = useSelector((state) => state.user?.accessToken);
  const terbatasRefund = useSelector((state) => Boolean(state.user?.aksesTerbatasRefund));
  if (terbatasRefund) return <Navigate to="/dashboard/wali/kantin" replace />;
  if (!sesiPresensiSaja(accessToken)) return children;
  return <Navigate to={JALUR_PORTAL_PRESENSI} replace state={{ info: INFO_SANDI_PRESENSI_SAJA }} />;
}

GerbangGantiSandiAkun.propTypes = { children: PropTypes.node };
