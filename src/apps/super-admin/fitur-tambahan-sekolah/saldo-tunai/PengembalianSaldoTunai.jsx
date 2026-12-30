import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, AlertTitle, Box, Button, CircularProgress, Typography } from '@mui/material';
import axiosInstance from 'src/utils/axiosInstance';
import ParentCard from 'src/components/shared/ParentCard';
import { jagaMutasiSesi, rekamSesi } from 'src/utils/cacheSesi';
import { ulangKueri } from 'src/utils/semesterKosong';
import DialogPengembalianTunai from './DialogPengembalianTunai';
import TabelSaldoTunai from './TabelSaldoTunai';
import { formatRupiah } from '../../../admin-kantin/kantin';
import {
  KUNCI_RIWAYAT_TUNAI, KUNCI_SALDO_TUNAI, URL_PENGEMBALIAN, URL_SALDO_TUNAI, bacaDaftarTunai, hasilGalat, hasilPeriksa,
  hasilPeriksaGagal, hasilTercatat, parameterPeriksa, pastikanKuitansiBaru, pesanGalatDaftar, susunBadan, tandaPersetujuan, teksSaldoBerubah,
} from './saldoTunai';
import {
  akhiriKiriman, catatHasil, kirimanMurid, mulaiKiriman, mulaiPeriksa, nomorKirimanBaru, selesaiPeriksa, tutupHasil, useKeadaanKiriman,
} from './simpananKiriman';

/**
 * Pengembalian saldo tunai murid aktif selama kantin sekolah mati. Pemanggil memasang `key` per sekolah: berpindah sekolah
 * membuang dialog milik sekolah sebelumnya. Kiriman yang masih berjalan dan hasilnya disimpan per sekolah di luar komponen
 * (`simpananKiriman.js`), jadi tetap ada saat halaman dibuka lagi.
 *
 * `saklar` (`bacaSaklarKantin`): 'mati' menampilkan bagian ini; 'tanpa_baris' tetap meminta daftar, tetapi bagiannya hanya tampil
 * bila ada murid bersaldo atau daftarnya gagal dimuat; selain itu tidak ada GET. Hasil dan kiriman berjalan tetap tampil pada semua keadaan.
 *
 * `versiSaklar` (waktu saklar terakhir diubah) ikut di kunci kueri: daftar dari masa mati sebelumnya tidak dipakai ulang.
 */
const PengembalianSaldoTunai = ({ sekolahId, saklar, versiSaklar = null }) => {
  const queryClient = useQueryClient();
  const userId = useSelector((state) => state.user?.userId);
  const { berjalan, hasil } = useKeadaanKiriman(sekolahId);
  // { siswaId, masihSah, memeriksa, disetujui }; `disetujui` berisi tanda data yang dicentang petugas, atau null.
  const [terpilih, setTerpilih] = useState(null);
  const [galatDialog, setGalatDialog] = useState('');
  // Pemeriksaan saldo yang sudah ditinggalkan (dialog ditutup atau dibuka untuk murid lain) tidak mengubah dialog.
  const urutan = useRef(0);
  const kotak = useRef(null);
  // Jawaban dapat tiba sesudah halaman ditinggalkan: tidak ada lagi dialog untuk menampilkan galatnya.
  const terpasang = useRef(false);
  useLayoutEffect(() => {
    terpasang.current = true;
    return () => { terpasang.current = false; };
  }, []);

  const kantinMati = saklar === 'mati' || saklar === 'tanpa_baris';
  const kunciDaftar = [KUNCI_SALDO_TUNAI, sekolahId, versiSaklar];
  const daftar = useQuery({
    queryKey: kunciDaftar,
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
    // Riwayat yang sedang terbuka kembali ke halaman pertama: satu GET, bukan satu per halaman yang sudah dimuat.
    queryClient.resetQueries({ queryKey: [KUNCI_RIWAYAT_TUNAI, sekolahId] });
  };
  const segarkanSaklar = () => {
    queryClient.invalidateQueries({ queryKey: ['fitur-sekolah', sekolahId] });
  };

  /** `teksGalat(saldoKini)`: alasan pemeriksaan ulang, dilengkapi begitu saldo terbarunya diketahui. */
  const periksaSaldo = async ({ siswaId, masihSah }, teksGalat = () => '') => {
    urutan.current += 1;
    const milik = urutan.current;
    setGalatDialog(teksGalat());
    setTerpilih({ siswaId, masihSah, memeriksa: true, disetujui: null });
    const jawaban = await daftar.refetch();
    if (milik !== urutan.current) return;
    if (masihSah() === false) {
      tutupDialog();
      return;
    }
    setTerpilih({ siswaId, masihSah, memeriksa: false, disetujui: null });
    if (jawaban.isError) return;
    const murid = jawaban.data?.find((item) => item.siswa_id === siswaId);
    setGalatDialog(teksGalat(murid?.saldo));
    // Murid hilang dari daftar dapat berarti kantin sudah dinyalakan dari tempat lain.
    if (!murid) segarkanSaklar();
  };

  const ambilPengembalianMurid = async (untuk, masihSah, halaman) => {
    const response = await axiosInstance.get(URL_PENGEMBALIAN, { params: parameterPeriksa(untuk, halaman), sesiMasihSama: masihSah });
    return response.data;
  };

  const mutasi = useMutation({
    // Callback di luar penjaga (seperti halaman saklar) supaya kiriman selalu diakhiri. Callback opsi tetap dipanggil TanStack
    // sesudah komponen dilepas, jadi hasilnya sampai ke simpanan walau halaman sudah ditinggalkan.
    ...jagaMutasiSesi({
      mutationFn: async (dikirim) => {
        const { badan, masihSah } = dikirim;
        await pastikanKuitansiBaru((halaman) => ambilPengembalianMurid(dikirim, masihSah, halaman), dikirim);
        const response = await axiosInstance.post(URL_SALDO_TUNAI, badan, { sesiMasihSama: masihSah });
        return response.data;
      },
    }),
    onSuccess: (badan, kiriman) => {
      tutupDialog();
      if (kiriman.masihSah() === false) return;
      catatHasil(sekolahId, hasilTercatat(badan, kiriman));
      segarkanDaftar();
    },
    onError: (galat, kiriman) => {
      if (kiriman.masihSah() === false) {
        tutupDialog();
        return;
      }
      const catatan = hasilGalat(galat, kiriman);
      if (catatan.segarkanSaklar) segarkanSaklar();
      if (!catatan.tutup && terpasang.current) {
        if (catatan.periksaUlang) {
          periksaSaldo(kiriman, (saldoKini) => teksSaldoBerubah(kiriman, saldoKini));
          return;
        }
        setGalatDialog(catatan.teks);
      } else {
        tutupDialog();
        catatHasil(sekolahId, catatan);
      }
      segarkanDaftar();
    },
    onSettled: (_badan, _galat, kiriman) => akhiriKiriman(sekolahId, kiriman),
  });

  // Selagi mengirim, dialog menampilkan murid yang dikirim: daftar dapat disegarkan lebih dulu daripada jawaban POST.
  const kiriman = terpilih && berjalan.find((k) => k.siswaId === terpilih.siswaId);
  const muridDialog = terpilih && (
    kiriman ? kiriman.murid : daftar.data?.find((item) => item.siswa_id === terpilih.siswaId) ?? null
  );

  // Kantin dinyalakan (dari mana pun) selagi dialog terbuka: tidak ada lagi yang boleh dicatat.
  if (!kantinMati && terpilih && !kiriman) {
    setTerpilih(null);
    setGalatDialog('');
  } else if (terpilih?.disetujui && terpilih.disetujui !== tandaPersetujuan(muridDialog)) {
    // Murid hilang atau datanya berubah: persetujuan dibuang, jadi tidak hidup lagi bila data lama kembali.
    setTerpilih({ ...terpilih, disetujui: null });
  }

  let tahap = 'siap';
  if (terpilih?.memeriksa || (!kiriman && daftar.isPending)) tahap = 'memeriksa';
  else if (!kiriman && daftar.isError) tahap = 'gagal';

  // Tombol baris dapat berada jauh di bawah: hasil baru (paling atas) digulir ke layar.
  useEffect(() => {
    if (hasil.length > 0) kotak.current?.scrollIntoView?.({ block: 'start' });
  }, [hasil]);

  const bukaDialog = (item) => {
    if (kirimanMurid(sekolahId, item.siswa_id)) return;
    periksaSaldo({ siswaId: item.siswa_id, masihSah: rekamSesi() });
  };

  const setujui = (ya) => setTerpilih((kini) => kini && { ...kini, disetujui: ya ? tandaPersetujuan(muridDialog) : null });

  const kirim = ({ bukti, catatan }) => {
    if (!terpilih?.disetujui || terpilih.memeriksa) return;
    if (terpilih.masihSah() === false) {
      tutupDialog();
      return;
    }
    // Dibaca langsung dari cache, bukan dari render: penyegaran dapat dimulai atau gagal sesudah tombolnya digambar.
    const kini = queryClient.getQueryState(kunciDaftar);
    if (kini?.status !== 'success' || kini.fetchStatus !== 'idle') return;
    const murid = kini.data.find((item) => item.siswa_id === terpilih.siswaId);
    if (tandaPersetujuan(murid) !== terpilih.disetujui) return;
    const baru = {
      nomor: nomorKirimanBaru(),
      dikirimPada: Date.now(),
      sekolahId,
      badan: susunBadan({ siswaId: murid.siswa_id, sekolahId, nominal: murid.saldo, bukti, catatan }),
      siswaId: murid.siswa_id,
      nama: murid.nama_siswa || 'murid ini',
      nisn: murid.nis,
      kuitansi: bukti.trim(),
      nominal: murid.saldo,
      murid,
      masihSah: terpilih.masihSah,
    };
    // Penjaga sinkron: klik kedua dapat tiba sebelum render ulang mematikan tombol.
    if (!mulaiKiriman(sekolahId, baru)) return;
    setGalatDialog('');
    mutasi.mutate(baru);
  };

  /** Satu GET per klik. Seperti kiriman, hasilnya ditulis ke simpanan sehingga sampai walau halaman ditinggalkan. */
  const periksaPencatatan = async (catatan) => {
    const bertanda = mulaiPeriksa(sekolahId, catatan);
    if (!bertanda) return;
    const { kiriman: diperiksa } = catatan;
    const masihSah = rekamSesi();
    let baru;
    try {
      baru = hasilPeriksa(await ambilPengembalianMurid(diperiksa, masihSah), diperiksa, userId);
    } catch {
      baru = hasilPeriksaGagal(diperiksa);
    }
    if (masihSah() === false) return;
    selesaiPeriksa(sekolahId, bertanda, baru);
    segarkanDaftar();
  };

  // `errorUpdateCount`: galatnya hilang selama "Coba lagi" berjalan, tetapi bagiannya tidak boleh ikut hilang.
  const pernahGagal = !daftar.isSuccess && daftar.errorUpdateCount > 0;
  const tampil = saklar === 'mati' || (saklar === 'tanpa_baris' && (daftar.data?.length > 0 || pernahGagal));
  if (!tampil && hasil.length === 0 && berjalan.length === 0 && !terpilih) return null;

  return (
    <Box ref={kotak} sx={{ mt: 3, scrollMarginTop: '96px' }}>
      {hasil.map((catatan) => (
        <Alert
          key={catatan.nomor}
          severity={catatan.warna}
          variant={catatan.jenis === 'tercatat' ? 'filled' : 'standard'}
          closeText="Tutup"
          onClose={catatan.memeriksa ? undefined : () => tutupHasil(sekolahId, catatan)}
          // Nomor kuitansi dapat sepanjang 100 karakter tanpa spasi.
          sx={{ mb: 2, overflowWrap: 'anywhere' }}
        >
          {catatan.judul && <AlertTitle>{catatan.judul}</AlertTitle>}
          {catatan.teks}
          {catatan.kiriman && (
            <Box sx={{ mt: 1 }}>
              <Button
                color="inherit"
                size="small"
                variant="outlined"
                disabled={Boolean(catatan.memeriksa)}
                onClick={() => periksaPencatatan(catatan)}
              >
                {catatan.memeriksa ? 'Memeriksa...' : 'Periksa pencatatan'}
              </Button>
            </Box>
          )}
        </Alert>
      ))}

      {berjalan.map(({ siswaId, nama, nominal }) => (
        <Alert key={siswaId} severity="info" sx={{ mb: 2 }}>
          Pengembalian tunai {formatRupiah(nominal)} untuk {nama} sedang dicatat. Jangan serahkan uang sebelum hasilnya tampil.
        </Alert>
      ))}

      {tampil && (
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
                : <TabelSaldoTunai murid={daftar.data} sedangDicatat={berjalan.map((k) => k.siswaId)} onCatat={bukaDialog} />}
            </>
          )}
        </ParentCard>
      )}

      {terpilih && (
        <DialogPengembalianTunai
          key={terpilih.siswaId}
          murid={muridDialog}
          tahap={tahap}
          disetujui={Boolean(terpilih.disetujui)}
          memeriksaUlang={daftar.isFetching}
          sibuk={Boolean(kiriman)}
          galat={galatDialog}
          onSetujui={setujui}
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
  saklar: PropTypes.oneOf(['mati', 'menyala', 'tanpa_baris']),
  versiSaklar: PropTypes.string,
};

export default PengembalianSaldoTunai;
