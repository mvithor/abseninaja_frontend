import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, CircularProgress, Typography } from '@mui/material';
import axiosInstance from 'src/utils/axiosInstance';
import ParentCard from 'src/components/shared/ParentCard';
import { jagaMutasiSesi, rekamSesi } from 'src/utils/cacheSesi';
import { ulangKueri } from 'src/utils/semesterKosong';
import DialogPengembalianTunai from './DialogPengembalianTunai';
import TabelSaldoTunai from './TabelSaldoTunai';
import {
  KUNCI_SALDO_TUNAI, URL_SALDO_TUNAI, bacaDaftarTunai, hasilGalat, hasilTercatat, pesanGalatDaftar, susunBadan, tambahHasil,
} from './saldoTunai';

/**
 * Pengembalian saldo tunai murid aktif selama kantin sekolah mati. Pemanggil memasang `key` per sekolah: berpindah sekolah
 * membuang dialog, hasil, dan jawaban yang masih terbang milik sekolah sebelumnya.
 *
 * Komponen tetap terpasang saat kantin menyala, tanpa bagian daftar dan tanpa GET, supaya hasil pencatatan terakhir (termasuk
 * peringatan "belum pasti") tidak ikut hilang ketika status saklar berubah.
 *
 * `versiSaklar` (waktu saklar terakhir diubah) ikut di kunci kueri: daftar dari masa mati sebelumnya tidak dipakai ulang.
 */
const PengembalianSaldoTunai = ({ sekolahId, kantinMati, versiSaklar = null }) => {
  const queryClient = useQueryClient();
  const [hasil, setHasil] = useState([]);
  const [terpilih, setTerpilih] = useState(null);
  const [galatDialog, setGalatDialog] = useState('');
  // Ref, bukan state: klik kedua dapat tiba sebelum render ulang mematikan tombol.
  const mengirim = useRef(false);
  // Pemeriksaan saldo yang sudah ditinggalkan (dialog ditutup atau dibuka untuk murid lain) tidak mengubah dialog.
  const urutan = useRef(0);
  const kotak = useRef(null);

  const daftar = useQuery({
    queryKey: [KUNCI_SALDO_TUNAI, sekolahId, versiSaklar],
    queryFn: async ({ signal }) => {
      const response = await axiosInstance.get(URL_SALDO_TUNAI, {
        params: { jenis: 'aktif_kantin_mati', sekolah_id: sekolahId },
        signal,
      });
      return bacaDaftarTunai(response.data?.data, sekolahId);
    },
    enabled: kantinMati,
    gcTime: 0,
    // Jawaban yang tiba tetapi tidak terbaca akan sama saja bila diulang.
    retry: (jumlahGagal, galat) => !galat?.pesanLayar && ulangKueri(jumlahGagal, galat),
  });

  const tutupDialog = () => {
    urutan.current += 1;
    setTerpilih(null);
    setGalatDialog('');
  };

  const segarkanDaftar = () => {
    queryClient.invalidateQueries({ queryKey: [KUNCI_SALDO_TUNAI, sekolahId] });
  };
  const segarkanSaklar = () => {
    queryClient.invalidateQueries({ queryKey: ['fitur-sekolah', sekolahId] });
  };

  const mutasi = useMutation({
    // `onSuccess` dan `onError` di luar penjaga (seperti halaman saklar) supaya dialog tidak menggantung bila sesi berganti.
    ...jagaMutasiSesi({
      mutationFn: async ({ badan, masihSah }) => {
        const response = await axiosInstance.post(URL_SALDO_TUNAI, badan, { sesiMasihSama: masihSah });
        return response.data;
      },
    }),
    onSuccess: (badan, variabel) => {
      tutupDialog();
      if (variabel.masihSah() === false) return;
      setHasil((lama) => tambahHasil(lama, hasilTercatat(badan, variabel)));
      segarkanDaftar();
    },
    onError: (galat, variabel) => {
      if (variabel.masihSah() === false) {
        tutupDialog();
        return;
      }
      const catatan = hasilGalat(galat, variabel);
      if (catatan.tutup) {
        tutupDialog();
        setHasil((lama) => tambahHasil(lama, catatan));
      } else {
        setGalatDialog(catatan.teks);
      }
      if (catatan.segarkanSaklar) segarkanSaklar();
      segarkanDaftar();
    },
    onSettled: () => {
      mengirim.current = false;
    },
  });

  // Kantin dinyalakan (dari mana pun) selagi dialog terbuka: tidak ada lagi yang boleh dicatat.
  if (!kantinMati && terpilih && !mutasi.isPending) {
    setTerpilih(null);
    setGalatDialog('');
  }

  // Tombol baris dapat berada jauh di bawah: hasil baru digulir ke layar.
  useEffect(() => {
    if (hasil.length > 0) kotak.current?.scrollIntoView?.({ block: 'nearest' });
  }, [hasil]);

  const periksaSaldo = async ({ siswaId, masihSah }) => {
    urutan.current += 1;
    const milik = urutan.current;
    setGalatDialog('');
    setTerpilih({ siswaId, masihSah, tahap: 'memeriksa' });
    const jawaban = await daftar.refetch();
    if (milik !== urutan.current) return;
    if (masihSah() === false) {
      tutupDialog();
      return;
    }
    const gagal = jawaban.isError || !jawaban.data;
    setTerpilih({ siswaId, masihSah, tahap: gagal ? 'gagal' : 'siap' });
    // Murid hilang dari daftar dapat berarti kantin sudah dinyalakan dari tempat lain.
    if (!gagal && !jawaban.data.some((item) => item.siswa_id === siswaId)) segarkanSaklar();
  };

  const bukaDialog = (item) => {
    if (mengirim.current) return;
    periksaSaldo({ siswaId: item.siswa_id, masihSah: rekamSesi() });
  };

  // Selagi mengirim dialog menampilkan murid yang dikirim: daftar dapat disegarkan lebih dulu daripada jawaban POST.
  const muridDialog = terpilih && (
    (mutasi.isPending && terpilih.dikirim) || daftar.data?.find((item) => item.siswa_id === terpilih.siswaId) || null
  );

  const kirim = ({ bukti, catatan, nominal }) => {
    if (mengirim.current || terpilih?.tahap !== 'siap') return;
    if (terpilih.masihSah() === false) {
      tutupDialog();
      return;
    }
    // Hanya nominal yang disetujui di dialog yang boleh dikirim.
    if (muridDialog?.saldo !== nominal) return;
    mengirim.current = true;
    setGalatDialog('');
    setTerpilih({ ...terpilih, dikirim: muridDialog });
    mutasi.mutate({
      badan: susunBadan({ siswaId: terpilih.siswaId, bukti, catatan }),
      siswaId: terpilih.siswaId,
      nama: muridDialog.nama_siswa || 'murid ini',
      nominal,
      masihSah: terpilih.masihSah,
    });
  };

  if (!kantinMati && hasil.length === 0 && !terpilih) return null;

  return (
    <Box ref={kotak} sx={{ mt: 3 }}>
      {hasil.map((catatan, i) => (
        <Alert
          key={`${i}-${catatan.siswaId}`}
          severity={catatan.warna}
          closeText="Tutup"
          onClose={() => setHasil((lama) => lama.filter((lain) => lain !== catatan))}
          sx={{ mb: 2 }}
        >
          {catatan.teks}
        </Alert>
      ))}

      {kantinMati && (
        <ParentCard title="Pengembalian Saldo Tunai">
          <Typography color="text.secondary" sx={{ mb: 2 }}>
            Murid aktif yang masih punya saldo selama kantin mati. Dompet yang dibekukan dan murid yang masih punya pengajuan
            pengembalian tidak muncul di sini.
          </Typography>
          {daftar.isPending && (
            <Box role="status" aria-label="Memuat daftar saldo murid" sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
              <CircularProgress />
            </Box>
          )}
          {daftar.isError && (
            <Alert
              severity="error"
              action={(
                <Button color="inherit" size="small" disabled={daftar.isFetching} onClick={() => daftar.refetch()}>Coba lagi</Button>
              )}
            >
              {pesanGalatDaftar(daftar.error)}
            </Alert>
          )}
          {daftar.isSuccess && (
            <>
              <Button size="small" disabled={daftar.isFetching} onClick={() => daftar.refetch()} sx={{ mb: 1 }}>
                {daftar.isFetching ? 'Memuat ulang...' : 'Muat ulang daftar'}
              </Button>
              {daftar.data.length === 0
                ? <Typography>Tidak ada saldo murid yang perlu dikembalikan di sekolah ini.</Typography>
                : <TabelSaldoTunai murid={daftar.data} onCatat={bukaDialog} />}
            </>
          )}
        </ParentCard>
      )}

      {terpilih && (
        <DialogPengembalianTunai
          key={terpilih.siswaId}
          murid={muridDialog}
          tahap={terpilih.tahap}
          sibuk={mutasi.isPending}
          galat={galatDialog}
          onKirim={kirim}
          onTutup={tutupDialog}
          onPeriksaUlang={() => periksaSaldo(terpilih)}
        />
      )}
    </Box>
  );
};

PengembalianSaldoTunai.propTypes = {
  sekolahId: PropTypes.number.isRequired,
  kantinMati: PropTypes.bool.isRequired,
  versiSaklar: PropTypes.string,
};

export default PengembalianSaldoTunai;
