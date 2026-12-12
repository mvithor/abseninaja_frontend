import PropTypes from 'prop-types';
import { Button, Typography } from '@mui/material';
import { Link, Outlet } from 'react-router-dom';
import { useSelector } from 'react-redux';
import useLogout from 'src/hooks/useLogout';
import { pilihPresensiDinyatakanMati } from 'src/utils/sekolahSesi';
import KartuPresensi from './KartuPresensi';
import { PENJELASAN_FITUR_MATI, judulFiturMati, tujuanKembaliGerbang } from './gerbangPresensi';

/**
 * Gerbang rute presensi (admin, kepala sekolah, portal staf dan guru). Bila sesi MENYATAKAN `presensi_pegawai` mati,
 * halaman tidak dipasang: tanpa GET, hanya panel "fitur tidak aktif" dengan jalan kembali. Sesi yang tidak tahu
 * (server lama, sekolah null, `fiturAktif` hilang) tidak diblokir; 403 FITUR_TIDAK_AKTIF dari server tetap ditangani
 * halaman untuk sakelar yang berubah saat sesi berjalan. `fiturAktif` disegarkan useKonteks, jadi panel hilang sendiri
 * begitu fitur dinyalakan.
 *
 * Dipakai sebagai elemen rute tata letak (anak lewat `Outlet`) atau pembungkus (`children`).
 */
export default function GerbangFiturPresensi({ portalAsal, children }) {
  const mati = useSelector(pilihPresensiDinyatakanMati);
  const user = useSelector((state) => state.user);
  const keluar = useLogout();
  if (!mati) return children ?? <Outlet />;
  const kembali = tujuanKembaliGerbang(user, portalAsal);
  return (
    <KartuPresensi component="div" role="status" sx={{ m: { xs: 2, sm: 3 }, maxWidth: 560 }}>
      <Typography variant="h6" component="h1" sx={{ mb: 0.5 }}>{judulFiturMati(portalAsal)}</Typography>
      <Typography variant="body2" color="text.secondary">{PENJELASAN_FITUR_MATI}</Typography>
      {kembali ? (
        <Button component={Link} to={kembali.path} variant="contained" disableElevation sx={{ mt: 2, minHeight: 44 }}>
          {kembali.label}
        </Button>
      ) : (
        <Button onClick={keluar} variant="outlined" sx={{ mt: 2, minHeight: 44 }}>Keluar</Button>
      )}
    </KartuPresensi>
  );
}

GerbangFiturPresensi.propTypes = {
  portalAsal: PropTypes.oneOf(['admin-sekolah', 'kepala-sekolah', 'presensi-pegawai']).isRequired,
  children: PropTypes.node,
};
