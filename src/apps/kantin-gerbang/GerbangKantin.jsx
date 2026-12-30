// Gerbang rute kantin untuk admin sekolah dan admin kantin. `jenis="jual"`: pendaftaran, menu jual, kasir, isi saldo;
// `jenis="riwayat"`: pencairan dan riwayat, yang tetap dibuka sekolah yang pernah memakai kantin. Saat ditutup, halaman
// tidak dipasang sehingga tidak ada panggilan API kantin darinya.
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, CircularProgress } from '@mui/material';
import axiosInstance from 'src/utils/axiosInstance';
import { ambilKonteks, kunciKonteks } from 'src/hooks/useKonteks';
import { fiturTerakhirMati } from 'src/utils/sekolahSesi';
import { AKAR_ADMIN, AKAR_KANTIN } from 'src/theme/admin/rute';
import {
  adaUnitKantin, FITUR_KANTIN, PENJELASAN_RIWAYAT_KANTIN, PESAN_KANTIN_MATI, sakelarKantin,
} from './aturanKantin';
import { useUnitKantinSaatMati } from './useModeKantin';

const TUJUAN_RIWAYAT = {
  'admin sekolah': [
    { to: `${AKAR_ADMIN}/kantin/transaksi`, label: 'Transaksi' },
    { to: `${AKAR_ADMIN}/kantin/pencairan`, label: 'Pencairan dan rekonsiliasi' },
  ],
  'admin kantin': [
    { to: `${AKAR_KANTIN}/transaksi`, label: 'Riwayat transaksi' },
    { to: `${AKAR_KANTIN}/pencairan`, label: 'Pencairan dan rekonsiliasi' },
  ],
};

const Memuat = () => <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>;

export default function GerbangKantin({ jenis, children }) {
  const user = useSelector((state) => state.user);
  const sakelar = sakelarKantin(user);
  const terakhirMati = useSelector((state) => fiturTerakhirMati(state.user, FITUR_KANTIN));
  // Pengamat saja (`enabled: false`): GET konteks milik useKonteks di FullLayout.
  const konteks = useQuery({
    queryKey: kunciKonteks(user?.userId, user?.accessToken),
    queryFn: () => ambilKonteks(axiosInstance, user?.accessToken, user?.userId),
    enabled: false,
    retry: false,
  });
  const unit = useUnitKantinSaatMati();

  if (sakelar === 'aktif') return children;
  if (sakelar === 'belum') {
    // Sesudah muat ulang, larik tersimpan tanpa kantin: tunggu konteks pertama supaya tidak ada panggilan yang pasti
    // ditolak. Konteks gagal atau luring: halaman dipasang dan server yang memutuskan.
    const larik = konteks.data?.fiturAktif;
    const menunggu = terakhirMati && (
      (konteks.status === 'pending' && !konteks.isFetched && konteks.fetchStatus !== 'paused')
      || (Array.isArray(larik) && !larik.includes(FITUR_KANTIN))
    );
    return menunggu ? <Memuat /> : children;
  }

  const adminKantin = user?.role === 'admin kantin';
  const adaRiwayat = adminKantin || adaUnitKantin(unit.data);
  if (jenis === 'riwayat') {
    // Akun admin kantin selalu tertaut unit. Riwayat admin sekolah yang belum terbaca (galat, luring) tidak mengunci
    // halaman: bacaan riwayat tidak ditolak server.
    if (adminKantin || adaRiwayat) return children;
    // Hanya pengambilan PERTAMA yang ditunggu: pengambilan ulang sesudah galat tidak melepas halaman yang sudah dipasang.
    if (unit.data === undefined) return !unit.isFetched && unit.fetchStatus === 'fetching' ? <Memuat /> : children;
  }

  const tujuan = adaRiwayat ? TUJUAN_RIWAYAT[user?.role] ?? [] : [];
  return (
    <Alert severity="info" sx={{ m: 3 }}>
      {PESAN_KANTIN_MATI}
      {tujuan.length > 0 && ` ${PENJELASAN_RIWAYAT_KANTIN}`}
      {tujuan.length > 0 && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1 }}>
          {tujuan.map((t) => (
            <Button key={t.to} component={Link} to={t.to} variant="outlined" color="inherit" sx={{ minHeight: 44 }}>{t.label}</Button>
          ))}
        </Box>
      )}
    </Alert>
  );
}

GerbangKantin.propTypes = {
  jenis: PropTypes.oneOf(['jual', 'riwayat']).isRequired,
  children: PropTypes.node.isRequired,
};
