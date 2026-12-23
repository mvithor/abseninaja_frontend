import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Box, Button, Typography } from '@mui/material';
import { Link, Outlet } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { onlineManager, useQuery, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import useLogout from 'src/hooks/useLogout';
import { ambilKonteks, kunciKonteks } from 'src/hooks/useKonteks';
import { KUNCI_FITUR_PRESENSI_PEGAWAI, pilihPresensiDinyatakanMati, pilihPresensiTerakhirMati } from 'src/utils/sekolahSesi';
import KartuPresensi from './KartuPresensi';
import { PanelMemuat } from './PanelKeadaan';
import { sesiPresensiSaja } from './sesiPresensi';
import {
  PENJELASAN_FITUR_MATI, PENJELASAN_SESI_TERBATAS, PESAN_STATUS_GAGAL, PESAN_STATUS_MASIH_MATI, PESAN_STATUS_TIDAK_PASTI, tujuanKembaliGerbang,
} from './gerbangPresensi';
import { PESAN_FITUR_MATI } from './aturanPresensi';

/**
 * Gerbang rute presensi (kepala sekolah, portal staf dan guru). Halaman pengaturan admin TIDAK dipagari: titik dan jam kerja
 * diisi sebelum sakelar dinyalakan. Bila sesi MENYATAKAN `presensi_pegawai` mati (larik fitur diketahui dan tanpa kunci itu),
 * halaman tidak dipasang: tanpa GET data, hanya panel "fitur tidak aktif" dengan jalan kembali. Sesi yang tidak tahu
 * (server lama, `fiturAktif` hilang atau null, sesi hasil muat ulang yang belum menerima konteks segar, atau akun tanpa identitas
 * sekolah) tidak diblokir; 403 FITUR_TIDAK_AKTIF dari server tetap ditangani halaman untuk sakelar yang berubah saat sesi berjalan.
 *
 * Sesudah muat ulang halaman, larik tersimpan yang tanpa presensi belum boleh memblokir, tetapi halaman juga belum dipasang
 * selama GET konteks pertama berjalan, supaya tidak ada bacaan yang pasti ditolak. Konteks gagal, luring, atau tanpa larik:
 * halaman dipasang seperti biasa. Hanya pengambilan PERTAMA yang ditunggu: kueri gagal tanpa data kembali `pending` saat
 * diambil lagi (mis. disegarkan oleh 403 fitur mati dari halaman), dan melepas halaman di situ membuatnya berputar.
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
  const terakhirMati = useSelector(pilihPresensiTerakhirMati);
  // Pengamat saja (`enabled: false`): GET konteks milik useKonteks di FullLayout.
  const konteks = useQuery({
    queryKey: kunciKonteks(user?.userId, user?.accessToken),
    queryFn: () => ambilKonteks(axiosInstance, user?.accessToken, user?.userId),
    enabled: false,
    // Sama dengan useKonteks: opsi pengamat ini ikut berlaku pada kueri bersama.
    retry: false,
  });
  const larikKonteks = konteks.data?.fiturAktif;
  const menunggu = terakhirMati && (
    (konteks.status === 'pending' && !konteks.isFetched && konteks.fetchStatus !== 'paused')
    // Jawaban sudah tiba tetapi state sesi belum menerimanya.
    || (Array.isArray(larikKonteks) && !larikKonteks.includes(KUNCI_FITUR_PRESENSI_PEGAWAI))
  );

  if (!mati && menunggu) {
    return (
      <Box sx={{ m: { xs: 2, sm: 3 }, maxWidth: 560 }}>
        <PanelMemuat teks="Memuat status presensi..." />
      </Box>
    );
  }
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
      <Typography variant="h6" component="h1" sx={{ mb: 0.5 }}>{PESAN_FITUR_MATI}</Typography>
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
  portalAsal: PropTypes.oneOf(['kepala-sekolah', 'presensi-pegawai']).isRequired,
  children: PropTypes.node,
};
