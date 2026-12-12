import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Box, Button, Typography } from '@mui/material';
import { Link, Outlet } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { onlineManager, useQueryClient } from '@tanstack/react-query';
import useLogout from 'src/hooks/useLogout';
import { kunciKonteks } from 'src/hooks/useKonteks';
import { pilihPresensiDinyatakanMati } from 'src/utils/sekolahSesi';
import KartuPresensi from './KartuPresensi';
import { sesiPresensiSaja } from './sesiPresensi';
import {
  PENJELASAN_FITUR_MATI, PENJELASAN_SESI_TERBATAS, PESAN_STATUS_GAGAL, PESAN_STATUS_MASIH_MATI, PESAN_STATUS_TIDAK_PASTI, judulFiturMati, tujuanKembaliGerbang,
} from './gerbangPresensi';

/**
 * Gerbang rute presensi (admin, kepala sekolah, portal staf dan guru). Bila sesi MENYATAKAN `presensi_pegawai` mati (larik fitur diketahui dan tanpa kunci itu),
 * halaman tidak dipasang: tanpa GET data, hanya panel "fitur tidak aktif" dengan jalan kembali. Sesi yang tidak tahu
 * (server lama, `fiturAktif` hilang atau null, sesi hasil muat ulang yang belum menerima konteks segar, atau akun tanpa identitas
 * sekolah) tidak diblokir; 403 FITUR_TIDAK_AKTIF dari server tetap ditangani halaman untuk sakelar yang berubah saat sesi berjalan.
 *
 * Status fitur dibaca dari GET konteks (`useKonteks`, segar 60 detik). Panel memberi tombol "Muat ulang status" yang memakai
 * kueri konteks yang sama (permintaan yang sedang berjalan dipakai bersama, bukan GET baru). Status dinyatakan "sudah diperbarui"
 * hanya bila jawabannya membawa larik `fiturAktif`; GET sukses tanpa larik menampilkan "belum dapat dipastikan". Sesi presensi terbatas (SAJA)
 * hanya punya konteks terbatas tanpa status fitur, jadi panel menjelaskannya dan menawarkan "Masuk kembali".
 *
 * Pada portal presensi gerbang ini berdiri SESUDAH autentikasi dan peran tetapi SEBELUM pagar persona presensi, supaya guru
 * berpersona ganda yang persona presensinya ikut hilang bersama fitur melihat panel ini, bukan dialihkan diam-diam.
 * Dipakai sebagai elemen rute tata letak (anak lewat `Outlet`) atau pembungkus (`children`).
 */
export default function GerbangFiturPresensi({ portalAsal, children }) {
  const mati = useSelector(pilihPresensiDinyatakanMati);
  const user = useSelector((state) => state.user);
  const keluar = useLogout();
  const queryClient = useQueryClient();
  const [memuat, setMemuat] = useState(false);
  const [hasil, setHasil] = useState(null);
  const terpasang = useRef(true);
  useEffect(() => () => { terpasang.current = false; }, []);

  if (!mati) return children ?? <Outlet />;

  const kembali = tujuanKembaliGerbang(user, portalAsal);
  const terbatas = sesiPresensiSaja(user?.accessToken);

  const muatUlang = async () => {
    if (memuat) return;
    setMemuat(true);
    setHasil(null);
    const mulai = Date.now();
    const kunci = kunciKonteks(user?.userId, user?.accessToken);
    let berhasil = false;
    let adaBukti = false;
    try {
      // Luring: refetch akan dijeda tanpa akhir; langsung dilaporkan belum terbaca.
      if (onlineManager.isOnline()) {
        // `cancelRefetch: false`: GET konteks yang sudah berjalan dipakai bersama; tidak ada GET ganda.
        await queryClient.refetchQueries({ queryKey: kunci, exact: true }, { cancelRefetch: false });
        // `refetchQueries` selesai juga saat GET gagal, jadi hasilnya dibaca dari keadaan kueri: berhasil hanya bila kueri
        // berstatus success, tidak dijeda, dan datanya benar-benar diperbarui sesudah klik (tanpa pengamat aktif tidak ada GET, jadi data lama tidak dihitung).
        const keadaan = queryClient.getQueryState?.(kunci);
        berhasil = keadaan?.status === 'success' && keadaan.fetchStatus === 'idle' && (keadaan.dataUpdatedAt ?? 0) >= mulai;
        // Bukti status fitur: jawaban membawa larik `fiturAktif`. GET sukses tanpa larik (server campuran, jalur terbatas) hanya
        // memperbarui bidang lain dan tidak boleh dilaporkan sebagai status yang sudah diperbarui.
        adaBukti = berhasil && Array.isArray(keadaan.data?.fiturAktif);
      }
    } catch {
      berhasil = false;
    }
    if (!terpasang.current) return;
    setMemuat(false);
    if (!berhasil) setHasil({ jenis: 'alert', teks: PESAN_STATUS_GAGAL });
    else if (!adaBukti) setHasil({ jenis: 'alert', teks: PESAN_STATUS_TIDAK_PASTI, tidakPasti: true });
    else setHasil({ jenis: 'status', teks: PESAN_STATUS_MASIH_MATI });
  };

  return (
    <KartuPresensi component="div" role="status" sx={{ m: { xs: 2, sm: 3 }, maxWidth: 560 }}>
      <Typography variant="h6" component="h1" sx={{ mb: 0.5 }}>{judulFiturMati(portalAsal)}</Typography>
      <Typography variant="body2" color="text.secondary">{PENJELASAN_FITUR_MATI}</Typography>
      {terbatas && <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>{PENJELASAN_SESI_TERBATAS}</Typography>}
      {hasil && (
        <Typography variant="body2" sx={{ mt: 1, fontWeight: 600 }} color={hasil.jenis === 'alert' ? 'error' : undefined} role={hasil.jenis === 'alert' ? 'alert' : 'status'}>
          {hasil.teks}
        </Typography>
      )}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 2 }}>
        {terbatas ? (
          <Button onClick={keluar} variant="contained" disableElevation sx={{ minHeight: 44 }}>Masuk kembali</Button>
        ) : (
          <Button onClick={muatUlang} disabled={memuat} aria-busy={memuat} variant="contained" disableElevation sx={{ minHeight: 44 }}>
            {memuat ? 'Memuat ulang...' : (hasil?.jenis === 'alert' ? 'Coba lagi' : 'Muat ulang status')}
          </Button>
        )}
        {/* Status belum dapat dipastikan: masuk kembali memuat ulang status dan persona dari login. */}
        {!terbatas && hasil?.tidakPasti && <Button onClick={keluar} variant="outlined" sx={{ minHeight: 44 }}>Masuk kembali</Button>}
        {kembali ? (
          <Button component={Link} to={kembali.path} variant="outlined" sx={{ minHeight: 44 }}>{kembali.label}</Button>
        ) : (!terbatas && !hasil?.tidakPasti && <Button onClick={keluar} variant="outlined" sx={{ minHeight: 44 }}>Keluar</Button>)}
      </Box>
    </KartuPresensi>
  );
}

GerbangFiturPresensi.propTypes = {
  portalAsal: PropTypes.oneOf(['admin-sekolah', 'kepala-sekolah', 'presensi-pegawai']).isRequired,
  children: PropTypes.node,
};
