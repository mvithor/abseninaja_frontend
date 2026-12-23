import { useEffect, useState } from 'react';
import { Alert } from '@mui/material';
import { useLocation, useNavigate } from 'react-router-dom';
import { INFO_SANDI_PRESENSI_SAJA, PENJELASAN_SANDI_PRESENSI_SAJA } from './gerbangPresensi';

/**
 * Penjelasan di tujuan pengalihan: dibaca sekali dari state rute (`info`), lalu state dibuang dari riwayat agar muat ulang
 * tidak menampilkannya lagi. Dipasang di halaman Presensi, tujuan pengalihan /akun/ganti-password untuk sesi presensi terbatas.
 */
export default function InfoPengalihan() {
  const lokasi = useLocation();
  const navigate = useNavigate();
  const [teks] = useState(() => (lokasi.state?.info === INFO_SANDI_PRESENSI_SAJA ? PENJELASAN_SANDI_PRESENSI_SAJA : ''));
  const adaState = Boolean(lokasi.state?.info);
  useEffect(() => {
    if (adaState) navigate(`${lokasi.pathname}${lokasi.search ?? ''}`, { replace: true, state: null });
  }, [adaState, lokasi.pathname, lokasi.search, navigate]);
  const [terbuka, setTerbuka] = useState(true);
  if (!teks || !terbuka) return null;
  return <Alert severity="info" onClose={() => setTerbuka(false)} sx={{ mt: 1 }}>{teks}</Alert>;
}
