import PropTypes from 'prop-types';
import { Button, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import KartuPresensi from 'src/apps/presensi-pegawai/KartuPresensi';
import { sesiPresensiSaja } from 'src/apps/presensi-pegawai/sesiPresensi';
import {
  JALUR_PORTAL_PRESENSI, JUDUL_SANDI_PRESENSI_SAJA, PENJELASAN_SANDI_PRESENSI_SAJA,
} from 'src/apps/presensi-pegawai/gerbangPresensi';

/**
 * Rute akun /akun/ganti-password: sesi presensi terbatas (`aksesPresensiWeb: "SAJA"`) pasti ditolak 403
 * SESI_PRESENSI_SAJA oleh server, jadi formulir tidak dipasang dan pengguna diarahkan ke portal presensi dengan
 * penjelasan. Sesi lain melihat formulir apa adanya.
 */
export default function GerbangGantiSandiAkun({ children }) {
  const accessToken = useSelector((state) => state.user?.accessToken);
  if (!sesiPresensiSaja(accessToken)) return children;
  return (
    <KartuPresensi component="div" role="status" sx={{ m: { xs: 2, sm: 3 }, maxWidth: 560 }}>
      <Typography variant="h6" component="h1" sx={{ mb: 0.5 }}>{JUDUL_SANDI_PRESENSI_SAJA}</Typography>
      <Typography variant="body2" color="text.secondary">{PENJELASAN_SANDI_PRESENSI_SAJA}</Typography>
      <Button component={Link} to={JALUR_PORTAL_PRESENSI} variant="contained" disableElevation sx={{ mt: 2, minHeight: 44 }}>
        Buka portal presensi
      </Button>
    </KartuPresensi>
  );
}

GerbangGantiSandiAkun.propTypes = { children: PropTypes.node };
