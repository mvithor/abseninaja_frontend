import { useState } from 'react';
import PropTypes from 'prop-types';
import { useInfiniteQuery } from '@tanstack/react-query';
import {
  Alert, Box, Button, CircularProgress, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography,
} from '@mui/material';
import axiosInstance from 'src/utils/axiosInstance';
import ParentCard from 'src/components/shared/ParentCard';
import { ulangKueri } from 'src/utils/semesterKosong';
import { BATAS_TUNAI, KUNCI_RIWAYAT_TUNAI, URL_PENGEMBALIAN, bacaHalamanRiwayat, pesanGalatDaftar, susunRiwayat } from './saldoTunai';

/** Dipasang hanya selagi riwayat terbuka, jadi tidak ada GET sebelum dibuka. Halaman berikutnya hanya diambil lewat tombol. */
export const IsiRiwayatTunai = ({ sekolahId }) => {
  const riwayat = useInfiniteQuery({
    queryKey: [KUNCI_RIWAYAT_TUNAI, sekolahId],
    queryFn: async ({ pageParam, signal }) => {
      const response = await axiosInstance.get(URL_PENGEMBALIAN, {
        params: { sekolah_id: sekolahId, page: pageParam, limit: BATAS_TUNAI.PERIKSA_MAX },
        signal,
      });
      return bacaHalamanRiwayat(response.data, sekolahId, pageParam);
    },
    initialPageParam: 1,
    getNextPageParam: (terakhir, semua) => (terakhir.adaLagi ? semua.length + 1 : undefined),
    gcTime: 0,
    // Penyegaran otomatis mengulang semua halaman yang sudah dimuat.
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: (jumlahGagal, galat) => !galat?.pesanLayar && ulangKueri(jumlahGagal, galat),
  });

  const isi = riwayat.data && susunRiwayat(riwayat.data.pages);

  return (
    <>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        Pengembalian tunai yang sudah dicatat di sekolah ini, terbaru di atas. Riwayat tidak menunjukkan apakah uangnya sudah
        diterima murid.
      </Typography>

      {isi?.baris.length > 0 && (
        <TableContainer sx={{ mb: 2 }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Waktu dicatat (WIB)</TableCell>
                <TableCell>Nama</TableCell>
                <TableCell>NISN</TableCell>
                <TableCell align="right">Nominal</TableCell>
                <TableCell>Nomor kuitansi</TableCell>
                <TableCell>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {isi.baris.map((baris) => (
                <TableRow key={baris.id}>
                  <TableCell>{baris.waktu}</TableCell>
                  <TableCell>{baris.nama}</TableCell>
                  <TableCell>{baris.nisn}</TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>{baris.nominal}</TableCell>
                  <TableCell sx={{ overflowWrap: 'anywhere', minWidth: { xs: 140, sm: 'auto' } }}>{baris.kuitansi}</TableCell>
                  <TableCell>{baris.status}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {isi?.baris.length === 0 && !isi.adaLagi && <Typography>Belum ada pengembalian tunai yang dicatat di sekolah ini.</Typography>}

      {isi?.adaLagi && (
        <Typography sx={{ mb: 1 }}>
          Baru {isi.dibaca.toLocaleString('id-ID')} dari {isi.total.toLocaleString('id-ID')} pengembalian yang diperiksa, termasuk yang
          bukan tunai. Catatan tunai yang lebih lama mungkin belum tampil.
        </Typography>
      )}

      {riwayat.isPending && (
        <Box role="status" aria-label="Memuat riwayat pengembalian tunai" sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress />
        </Box>
      )}

      {riwayat.isError && (
        <Alert
          severity="error"
          action={(
            <Button
              color="inherit"
              size="small"
              disabled={riwayat.isFetching}
              onClick={() => (isi ? riwayat.fetchNextPage() : riwayat.refetch())}
            >
              Coba lagi
            </Button>
          )}
        >
          {pesanGalatDaftar(riwayat.error, 'Riwayat pengembalian tunai gagal dimuat. Periksa koneksi, lalu coba lagi.')}
        </Alert>
      )}

      {isi?.adaLagi && !riwayat.isError && (
        <Button size="small" variant="outlined" disabled={riwayat.isFetching} onClick={() => riwayat.fetchNextPage()}>
          {riwayat.isFetching ? 'Memuat...' : 'Muat yang lebih lama'}
        </Button>
      )}
    </>
  );
};

IsiRiwayatTunai.propTypes = { sekolahId: PropTypes.number.isRequired };

/**
 * Riwayat pengembalian tunai satu sekolah, tertutup secara bawaan. Jalan pemulihan bila pemberitahuan "tercatat" hilang karena
 * halaman dimuat ulang, jadi tersedia juga saat kantin menyala. Pemanggil memasang `key` per sekolah.
 */
const RiwayatPengembalianTunai = ({ sekolahId }) => {
  const [terbuka, setTerbuka] = useState(false);
  return (
    <Box sx={{ mt: 3 }}>
      <ParentCard title="Riwayat pengembalian tunai">
        <Button size="small" aria-expanded={terbuka} onClick={() => setTerbuka(!terbuka)} sx={{ mb: terbuka ? 2 : 0 }}>
          {terbuka ? 'Tutup riwayat' : 'Buka riwayat'}
        </Button>
        {terbuka && <IsiRiwayatTunai sekolahId={sekolahId} />}
      </ParentCard>
    </Box>
  );
};

RiwayatPengembalianTunai.propTypes = { sekolahId: PropTypes.number.isRequired };

export default RiwayatPengembalianTunai;
