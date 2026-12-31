import { useState } from 'react';
import { useSelector } from 'react-redux';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableFooter,
  TableHead,
  TablePagination,
  TableRow,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import Alerts from 'src/components/alerts/Alerts';
import PageContainer from 'src/components/container/PageContainer';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import TablePaginationActions from 'src/components/table-pagination-actions/TablePaginationActions';
import Bingkai from 'src/components/ui/Bingkai';
import KepalaHalaman from 'src/components/ui/KepalaHalaman';
import KartuAngka from 'src/components/ui/KartuAngka';
import 'src/apps/admin-kantin/kantinDesain.css';
import useKirimSekali from 'src/apps/admin-kantin/useKirimSekali';
import { OPSI_MUTASI_TANPA_JEDA, klasifikasiHasilTidakPasti } from 'src/utils/hasilTidakPasti';
import { jagaMutasiSesi } from 'src/utils/cacheSesi';
import {
  ambilPencairanKegiatanSuperAdmin,
  ambilPencairanSuperAdmin,
  ambilPengembalianSuperAdmin,
  ambilSaldoKecilSuperAdmin,
  ambilTagihanPerluRefundSuperAdmin,
  catatPenutupanTunaiSuperAdmin,
  putuskanPencairanKegiatanSuperAdmin,
  putuskanPencairanSuperAdmin,
  putuskanPengembalianSuperAdmin,
  selesaikanManualPencairanSuperAdmin,
  selesaikanManualRefundSuperAdmin,
  selesaikanTagihanPerluRefundSuperAdmin,
} from 'src/apps/super-admin/kantin/api';
import { validasiPutuskanPencairanKegiatan } from 'src/apps/murid-edupay/aturanEdupayMurid';
import {
  ditolakAuthPg,
  formatRupiah,
  formatWaktu,
  labelStatusMurid,
  labelTahapPg,
  metaStatusPencairan,
  metaStatusPengembalian,
  pesanGalatKantin,
  pesanPenyediaPg,
} from 'src/apps/admin-kantin/kantin';

/** Baris galat tabel dengan tombol Coba Lagi agar kegagalan API tidak pernah tampil sebagai "tidak ada antrean" (Web #2). */
const BarisGalatTabel = ({ colSpan, error, fallback, onCobaLagi }) => (
  <TableRow>
    <TableCell colSpan={colSpan} sx={{ py: 3 }}>
      <Alert
        severity="error"
        action={(
          <Button color="inherit" size="small" onClick={onCobaLagi}>
            Coba lagi
          </Button>
        )}
      >
        {pesanGalatKantin(error, fallback)}
      </Alert>
    </TableCell>
  </TableRow>
);

const PersetujuanKantinPage = () => {
  const userId = useSelector((state) => state.user.userId);
  const queryClient = useQueryClient();

  const [tab, setTab] = useState(0);
  const [statusPencairan, setStatusPencairan] = useState('MENUNGGU_SUPER_ADMIN');
  const [pagePencairan, setPagePencairan] = useState(0);
  const [rowsPencairan, setRowsPencairan] = useState(20);
  const [statusRefund, setStatusRefund] = useState('MENUNGGU_SUPER_ADMIN');
  const [pageRefund, setPageRefund] = useState(0);
  const [rowsRefund, setRowsRefund] = useState(20);
  const [statusPerluRefund, setStatusPerluRefund] = useState('PERLU_REFUND');
  const [pagePerluRefund, setPagePerluRefund] = useState(0);
  const [rowsPerluRefund, setRowsPerluRefund] = useState(20);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [pesanTakPasti, setPesanTakPasti] = useState('');
  const [dialogError, setDialogError] = useState('');
  const [dialogTakPasti, setDialogTakPasti] = useState('');

  const [dialogTolak, setDialogTolak] = useState(null);
  const [alasanTolak, setAlasanTolak] = useState('');

  const [dialogManual, setDialogManual] = useState(null);
  const [keputusanManual, setKeputusanManual] = useState('SELESAI');
  const [referensiManual, setReferensiManual] = useState('');
  const [buktiManual, setBuktiManual] = useState('');
  const [catatanManual, setCatatanManual] = useState('');
  const [dibayarDiLuar, setDibayarDiLuar] = useState(false);

  const [dialogPerluRefund, setDialogPerluRefund] = useState(null);
  const [buktiPerluRefund, setBuktiPerluRefund] = useState('');
  const [catatanPerluRefund, setCatatanPerluRefund] = useState('');

  const [dialogTunaiKecil, setDialogTunaiKecil] = useState(null);
  const [buktiTunaiKecil, setBuktiTunaiKecil] = useState('');
  const [catatanTunaiKecil, setCatatanTunaiKecil] = useState('');

  // Tahap 3: Pencairan Dana Kegiatan Resmi Sekolah
  const [statusKegiatan, setStatusKegiatan] = useState('MENUNGGU_SUPER_ADMIN');
  const [dialogSetujuiKegiatan, setDialogSetujuiKegiatan] = useState(null);
  const [buktiKegiatan, setBuktiKegiatan] = useState('');

  const pencairanQuery = useQuery({
    queryKey: ['sa-kantin-pencairan', userId, statusPencairan, pagePencairan, rowsPencairan],
    queryFn: () =>
      ambilPencairanSuperAdmin({
        page: pagePencairan + 1,
        limit: rowsPencairan,
        ...(statusPencairan ? { status: statusPencairan } : {}),
      }),
    placeholderData: keepPreviousData,
  });

  const refundQuery = useQuery({
    queryKey: ['sa-kantin-refund', userId, statusRefund, pageRefund, rowsRefund],
    queryFn: () =>
      ambilPengembalianSuperAdmin({
        page: pageRefund + 1,
        limit: rowsRefund,
        ...(statusRefund ? { status: statusRefund } : {}),
      }),
    placeholderData: keepPreviousData,
  });

  const perluRefundQuery = useQuery({
    queryKey: ['sa-kantin-perlu-refund', userId, statusPerluRefund, pagePerluRefund, rowsPerluRefund],
    queryFn: () =>
      ambilTagihanPerluRefundSuperAdmin({
        page: pagePerluRefund + 1,
        limit: rowsPerluRefund,
        ...(statusPerluRefund ? { status: statusPerluRefund } : {}),
      }),
    placeholderData: keepPreviousData,
  });

  const saldoKecilQuery = useQuery({
    queryKey: ['sa-kantin-saldo-kecil', userId],
    queryFn: () => ambilSaldoKecilSuperAdmin({}),
  });

  const pencairanKegiatanQuery = useQuery({
    queryKey: ['sa-kantin-kegiatan-pencairan', userId, statusKegiatan],
    queryFn: () => ambilPencairanKegiatanSuperAdmin(statusKegiatan ? { status: statusKegiatan } : {}),
    placeholderData: keepPreviousData,
  });

  const segarkan = () => {
    queryClient.invalidateQueries({ queryKey: ['sa-kantin-pencairan', userId] });
    queryClient.invalidateQueries({ queryKey: ['sa-kantin-refund', userId] });
    queryClient.invalidateQueries({ queryKey: ['sa-kantin-perlu-refund', userId] });
    queryClient.invalidateQueries({ queryKey: ['sa-kantin-saldo-kecil', userId] });
    queryClient.invalidateQueries({ queryKey: ['sa-kantin-kegiatan-pencairan', userId] });
  };

  const PESAN_AKSI_BELUM_PASTI =
    'Hasil tindakan belum dapat dipastikan karena jawaban server tidak diterima. Daftar antrean sudah disegarkan; periksa status terbaru sebelum mengulangi.';

  const tanganiGalatAksi = (err, fallback, diDialog) => {
    segarkan();
    if (klasifikasiHasilTidakPasti(err).hasilTidakPasti) {
      const pesanPg = pesanPenyediaPg(err);
      const pesanBelumPasti = pesanPg
        ? `${pesanPg} Daftar antrean sudah disegarkan; periksa status terbaru sebelum mengulangi.`
        : PESAN_AKSI_BELUM_PASTI;
      if (diDialog) {
        setDialogError('');
        setDialogTakPasti(pesanBelumPasti);
      } else {
        setErrorMsg('');
      }
      setPesanTakPasti(pesanBelumPasti);
      return;
    }
    const pesan = pesanGalatKantin(err, fallback);
    if (diDialog) {
      setDialogTakPasti('');
      setDialogError(pesan);
    } else {
      setPesanTakPasti('');
      setErrorMsg(pesan);
    }
  };

  const keputusanPencairanMutation = useKirimSekali(jagaMutasiSesi({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationFn: putuskanPencairanSuperAdmin,
    onSuccess: (res) => {
      segarkan();
      setDialogTolak(null);
      setAlasanTolak('');
      setDialogError('');
      setDialogTakPasti('');
      setPesanTakPasti('');
      setErrorMsg('');
      setSuccessMsg(res?.msg || 'Keputusan pencairan kantin berhasil disimpan.');
    },
    onError: (err) => tanganiGalatAksi(err, 'Keputusan pencairan belum dapat diproses.', Boolean(dialogTolak)),
  }));

  const keputusanRefundMutation = useKirimSekali(jagaMutasiSesi({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationFn: putuskanPengembalianSuperAdmin,
    onSuccess: (res) => {
      segarkan();
      setDialogTolak(null);
      setAlasanTolak('');
      setDialogError('');
      setDialogTakPasti('');
      setPesanTakPasti('');
      setErrorMsg('');
      setSuccessMsg(res?.msg || 'Keputusan pengembalian saldo murid berhasil disimpan.');
    },
    onError: (err) => tanganiGalatAksi(err, 'Keputusan pengembalian saldo belum dapat diproses.', Boolean(dialogTolak)),
  }));

  const manualPencairanMutation = useKirimSekali(jagaMutasiSesi({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationFn: selesaikanManualPencairanSuperAdmin,
    onSuccess: (res) => {
      segarkan();
      setDialogManual(null);
      setReferensiManual('');
      setBuktiManual('');
      setCatatanManual('');
      setDialogError('');
      setDialogTakPasti('');
      setPesanTakPasti('');
      setErrorMsg('');
      setSuccessMsg(res?.msg || 'Penyelesaian manual pencairan berhasil dicatat.');
    },
    onError: (err) => tanganiGalatAksi(err, 'Penyelesaian manual pencairan belum dapat dicatat.', true),
  }));

  const manualRefundMutation = useKirimSekali(jagaMutasiSesi({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationFn: selesaikanManualRefundSuperAdmin,
    onSuccess: (res) => {
      segarkan();
      setDialogManual(null);
      setReferensiManual('');
      setBuktiManual('');
      setCatatanManual('');
      setDialogError('');
      setDialogTakPasti('');
      setPesanTakPasti('');
      setErrorMsg('');
      setSuccessMsg(res?.msg || 'Penyelesaian manual pengembalian saldo berhasil dicatat.');
    },
    onError: (err) => tanganiGalatAksi(err, 'Penyelesaian manual pengembalian saldo belum dapat dicatat.', true),
  }));

  const selesaikanPerluRefundMutation = useKirimSekali(jagaMutasiSesi({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationFn: selesaikanTagihanPerluRefundSuperAdmin,
    onSuccess: (res) => {
      segarkan();
      setDialogPerluRefund(null);
      setBuktiPerluRefund('');
      setCatatanPerluRefund('');
      setDialogError('');
      setDialogTakPasti('');
      setPesanTakPasti('');
      setErrorMsg('');
      setSuccessMsg(res?.msg || 'Pengembalian dana top-up berhasil dicatat selesai.');
    },
    onError: (err) => tanganiGalatAksi(err, 'Antrean dana perlu pengembalian belum dapat diselesaikan.', true),
  }));

  const catatTunaiKecilMutation = useKirimSekali(jagaMutasiSesi({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationFn: catatPenutupanTunaiSuperAdmin,
    onSuccess: (res) => {
      segarkan();
      setDialogTunaiKecil(null);
      setBuktiTunaiKecil('');
      setCatatanTunaiKecil('');
      setDialogError('');
      setDialogTakPasti('');
      setPesanTakPasti('');
      setErrorMsg('');
      setSuccessMsg(res?.msg || 'Penutupan tunai saldo kecil berhasil dicatat.');
    },
    onError: (err, variabel) => {
      if (err?.response?.status === 409 && err.response.data?.kode === 'SALDO_BERUBAH') {
        // Dialog memegang saldo lama, jadi ditutup: saldo baru hanya dapat dikonfirmasi dari daftar yang dimuat ulang.
        segarkan();
        setDialogTunaiKecil(null);
        setDialogError('');
        setDialogTakPasti('');
        setPesanTakPasti('');
        setErrorMsg(
          `Saldo ${dialogTunaiKecil?.nama_siswa || 'murid'} bukan lagi ${formatRupiah(variabel.saldo_dikonfirmasi)}, jadi penutupan tunai belum dicatat. Daftar dimuat ulang; periksa saldo terbaru lalu catat lagi.`,
        );
        return;
      }
      if (
        err?.response?.status === 422
        && err.response.data?.kode === 'SALDO_KOSONG'
        && typeof err.response.data?.msg === 'string'
        && /sudah Rp\s?0\b/i.test(err.response.data.msg)
      ) {
        // Hanya untuk saldo yang sudah Rp0 (biasanya kirim ulang atas pencatatan yang jawabannya terputus).
        // Peringatannya menetap selagi riwayat diperiksa; SALDO_KOSONG lain diteruskan ke tanganiGalatAksi.
        segarkan();
        setDialogTunaiKecil(null);
        setDialogError('');
        setDialogTakPasti('');
        setErrorMsg('');
        setSuccessMsg('');
        setPesanTakPasti(
          `Saldo ${dialogTunaiKecil?.nama_siswa || 'murid'} sudah Rp0, jadi penutupan tunai kemungkinan sudah tercatat. Daftar dimuat ulang; periksa riwayatnya di tab Pengembalian Saldo Murid dengan saringan Selesai.`,
        );
        return;
      }
      tanganiGalatAksi(err, 'Penutupan tunai saldo kecil belum dapat dicatat.', true);
    },
  }));

  const keputusanKegiatanMutation = useKirimSekali(jagaMutasiSesi({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationFn: putuskanPencairanKegiatanSuperAdmin,
    onSuccess: (res) => {
      segarkan();
      setDialogTolak(null);
      setDialogSetujuiKegiatan(null);
      setAlasanTolak('');
      setBuktiKegiatan('');
      setDialogError('');
      setDialogTakPasti('');
      setPesanTakPasti('');
      setErrorMsg('');
      setSuccessMsg(res?.msg || 'Keputusan pencairan kegiatan sekolah berhasil disimpan.');
    },
    onError: (err) => tanganiGalatAksi(err, 'Keputusan pencairan kegiatan sekolah belum dapat diproses.', true),
  }));

  const sibuk =
    keputusanPencairanMutation.isPending ||
    keputusanRefundMutation.isPending ||
    keputusanKegiatanMutation.isPending ||
    manualPencairanMutation.isPending ||
    manualRefundMutation.isPending ||
    selesaikanPerluRefundMutation.isPending ||
    catatTunaiKecilMutation.isPending;

  const bukaManual = (jenis, item, kode) => {
    setDialogManual({
      jenis,
      id: item.id,
      kode,
      referensiSaatIni: item.referensi_eksternal || '',
      ditolakAuth: ditolakAuthPg(item.tahap_pg),
    });
    setKeputusanManual('SELESAI');
    setReferensiManual(item.referensi_eksternal || '');
    setBuktiManual('');
    setCatatanManual('');
    setDibayarDiLuar(false);
    setDialogError('');
    setDialogTakPasti('');
  };
  // Tanpa referensi, server tidak dapat memeriksa transfer ke penyedia; petugas sendiri yang harus menyatakannya.
  const wajibPernyataan = Boolean(dialogManual)
    && keputusanManual === 'SELESAI'
    && !dialogManual.referensiSaatIni
    && !dialogManual.ditolakAuth
    && referensiManual.trim() === '';

  const daftarPencairan = pencairanQuery.data?.items || [];
  const totalPencairan = pencairanQuery.data?.pagination?.total ?? daftarPencairan.length;
  const daftarRefund = refundQuery.data?.items || [];
  const totalRefund = refundQuery.data?.pagination?.total ?? daftarRefund.length;
  const daftarPerluRefund = perluRefundQuery.data?.items || [];
  const totalPerluRefund = perluRefundQuery.data?.pagination?.total ?? daftarPerluRefund.length;
  const daftarSaldoKecil = saldoKecilQuery.data?.items || [];
  const biayaTransferKecil = saldoKecilQuery.data?.biaya_transfer ?? 2500;
  const daftarPencairanKegiatan = pencairanKegiatanQuery.data?.items || [];

  return (
    <PageContainer title="Persetujuan Kantin EduPay" description="Persetujuan dan rekonsiliasi keuangan kantin Super Admin">
      <Bingkai kelas="ktn">
        <div className="ktn-badan">
          <KepalaHalaman
            judul="Persetujuan Kantin EduPay"
            sub={['Verifikasi pencairan > Rp5 juta/hari, pengembalian saldo murid lulus/pindah, antrean dana perlu pengembalian, dan penutupan tunai saldo kecil.']}
          />

          <Alerts error={errorMsg} success={successMsg} />
          {pesanTakPasti && (
            <Alert severity="warning" onClose={() => setPesanTakPasti('')}>
              {pesanTakPasti}
            </Alert>
          )}

          <div className="ktn-kpi">
            <KartuAngka
              label="Antrean pencairan"
              angka={pencairanQuery.isError ? '-' : totalPencairan}
              keterangan={statusPencairan ? metaStatusPencairan(statusPencairan).label : 'Semua status pencairan'}
              onLihat={!pencairanQuery.isError && totalPencairan > 0 ? () => setTab(0) : undefined}
              tekan={tab === 0}
            />
            <KartuAngka
              label="Pengembalian saldo"
              angka={refundQuery.isError ? '-' : totalRefund}
              keterangan={statusRefund ? metaStatusPengembalian(statusRefund).label : 'Semua status pengembalian'}
              onLihat={!refundQuery.isError && totalRefund > 0 ? () => setTab(1) : undefined}
              tekan={tab === 1}
            />
            <KartuAngka
              label="Dana isi saldo perlu kembali"
              angka={perluRefundQuery.isError ? '-' : totalPerluRefund}
              keterangan={statusPerluRefund === 'DIKEMBALIKAN' ? 'Sudah dikembalikan' : 'Menunggu pengembalian'}
              onLihat={!perluRefundQuery.isError && totalPerluRefund > 0 ? () => setTab(2) : undefined}
              tekan={tab === 2}
            />
            <KartuAngka
              label="Saldo kecil tunai"
              angka={saldoKecilQuery.isError ? '-' : daftarSaldoKecil.length}
              keterangan={`Sisa saldo ≤ ${formatRupiah(biayaTransferKecil)}`}
              onLihat={!saldoKecilQuery.isError && daftarSaldoKecil.length > 0 ? () => setTab(3) : undefined}
              tekan={tab === 3}
            />
          </div>

          <section className="ktn-kartu">
            <div className="ktn-kartu-judul">
              <div>
                <h2>Antrean persetujuan & penanganan keuangan kantin</h2>
                <p>Pilih tab antrean di bawah untuk meninjau, menyetujui, menolak, atau mencatat penyelesaian manual berbukti.</p>
              </div>
            </div>

            <Tabs
              value={tab}
              onChange={(_, v) => setTab(v)}
              variant="scrollable"
              scrollButtons="auto"
              sx={{ mb: 2 }}
            >
              <Tab label="Pencairan Kantin (> Rp5 Juta/Hari)" />
              <Tab label="Pengembalian Saldo Murid" />
              <Tab label="Dana Isi Saldo Perlu Kembali" />
              <Tab label="Penutupan Tunai Saldo Kecil" />
              <Tab label="Pencairan Kegiatan Sekolah" />
            </Tabs>

            {tab === 0 && (
              <Stack spacing={2}>
                <div className="ktn-bilah" style={{ marginBottom: 0 }}>
                  <Typography variant="body2" color="text.secondary" sx={{ flex: '1 1 360px' }}>
                    Penarikan pedagang melebihi Rp5.000.000/hari per pedagang memerlukan persetujuan Super Admin. Transaksi yang macet saat diproses bank/PG dapat diselesaikan manual berbukti.
                  </Typography>
                  <CustomSelect
                    size="small"
                    displayEmpty
                    value={statusPencairan}
                    onChange={(e) => {
                      setStatusPencairan(e.target.value);
                      setPagePencairan(0);
                    }}
                    sx={{ minWidth: 210 }}
                  >
                    <MenuItem value="MENUNGGU_SUPER_ADMIN">Menunggu Super Admin</MenuItem>
                    <MenuItem value="DIPROSES">Sedang Diproses Bank/PG</MenuItem>
                    <MenuItem value="">Semua Status</MenuItem>
                    <MenuItem value="SELESAI">Selesai</MenuItem>
                    <MenuItem value="DIBATALKAN">Dibatalkan</MenuItem>
                  </CustomSelect>
                </div>

                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Waktu / Kode</TableCell>
                        <TableCell>Sekolah & Kantin</TableCell>
                        <TableCell>Rekening Tujuan</TableCell>
                        <TableCell align="right">Nominal / Bersih</TableCell>
                        <TableCell align="center">Status</TableCell>
                        <TableCell align="center">Aksi</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {pencairanQuery.isLoading ? (
                        <TableRow><TableCell colSpan={6} align="center" sx={{ py: 4 }}><CircularProgress size={26} /></TableCell></TableRow>
                      ) : pencairanQuery.isError ? (
                        <BarisGalatTabel
                          colSpan={6}
                          error={pencairanQuery.error}
                          fallback="Gagal memuat antrean pencairan kantin."
                          onCobaLagi={() => pencairanQuery.refetch()}
                        />
                      ) : daftarPencairan.length === 0 ? (
                        <TableRow><TableCell colSpan={6} align="center" sx={{ py: 4 }}><Typography color="text.secondary">Tidak ada antrean pencairan.</Typography></TableCell></TableRow>
                      ) : (
                        daftarPencairan.map((item) => {
                          const st = metaStatusPencairan(item.status);
                          return (
                            <TableRow key={item.id} hover>
                              <TableCell>
                                <Typography variant="body2" fontWeight={600}>{item.kode_pencairan}</Typography>
                                <Typography variant="caption" color="text.secondary">{formatWaktu(item.dibuat_pada, 'Asia/Jakarta')}</Typography>
                              </TableCell>
                              <TableCell>
                                <Typography variant="body2" fontWeight={600}>{item.sekolah?.nama || `Sekolah #${item.sekolah_id}`}</Typography>
                                <Typography variant="caption" color="text.secondary">{item.kantin?.nama_kantin || `Kantin #${item.kantin_id}`}</Typography>
                              </TableCell>
                              <TableCell>
                                <Typography variant="body2">{item.bank_snapshot || '-'} · {item.nomor_rekening_snapshot || '-'}</Typography>
                                <Typography variant="caption" color="text.secondary">a.n. {item.nama_pemilik_snapshot || '-'}</Typography>
                              </TableCell>
                              <TableCell align="right">
                                <Typography variant="body2" fontWeight={700}>{formatRupiah(item.nominal)}</Typography>
                                <Typography variant="caption" color="text.secondary">Bersih {formatRupiah(item.nominal_diterima)}</Typography>
                              </TableCell>
                              <TableCell align="center">
                                <Stack spacing={0.5} alignItems="center">
                                  <Chip size="small" label={st.label} color={st.color} />
                                  {item.tahap_pg && <Typography variant="caption" color="text.secondary">{labelTahapPg(item.tahap_pg)}</Typography>}
                                </Stack>
                              </TableCell>
                              <TableCell align="center">
                                {item.status === 'MENUNGGU_SUPER_ADMIN' ? (
                                  <Stack direction="row" spacing={1} justifyContent="center">
                                    <Button
                                      size="small"
                                      variant="contained"
                                      color="success"
                                      disabled={sibuk}
                                      onClick={() => keputusanPencairanMutation.mutate({ id: item.id, payload: { keputusan: 'SETUJUI' } })}
                                    >
                                      Setujui & Cairkan
                                    </Button>
                                    <Button
                                      size="small"
                                      variant="outlined"
                                      color="error"
                                      disabled={sibuk}
                                      onClick={() => {
                                        setDialogTolak({ jenis: 'pencairan', id: item.id });
                                        setAlasanTolak('');
                                        setDialogError('');
                                        setDialogTakPasti('');
                                      }}
                                    >
                                      Tolak
                                    </Button>
                                  </Stack>
                                ) : item.status === 'DIPROSES' ? (
                                  <Button
                                    size="small"
                                    variant="outlined"
                                    disabled={sibuk}
                                    onClick={() => bukaManual('pencairan', item, item.kode_pencairan)}
                                  >
                                    Selesaikan Manual
                                  </Button>
                                ) : (
                                  <Typography variant="caption" color="text.secondary">{item.bukti_manual || item.referensi_eksternal || item.alasan_tolak || 'Final'}</Typography>
                                )}
                              </TableCell>
                            </TableRow>
                          );
                        })
                      )}
                    </TableBody>
                    <TableFooter>
                      <TableRow>
                        <TablePagination
                          rowsPerPageOptions={[10, 20, 50]}
                          colSpan={6}
                          count={totalPencairan}
                          rowsPerPage={rowsPencairan}
                          page={pagePencairan}
                          onPageChange={(_, p) => setPagePencairan(p)}
                          onRowsPerPageChange={(e) => {
                            setRowsPencairan(parseInt(e.target.value, 10));
                            setPagePencairan(0);
                          }}
                          ActionsComponent={TablePaginationActions}
                        />
                      </TableRow>
                    </TableFooter>
                  </Table>
                </TableContainer>
              </Stack>
            )}

            {tab === 1 && (
              <Stack spacing={2}>
                <div className="ktn-bilah" style={{ marginBottom: 0 }}>
                  <Typography variant="body2" color="text.secondary" sx={{ flex: '1 1 360px' }}>
                    Seluruh pengajuan pengembalian saldo murid lulus/pindah diverifikasi Super Admin sebelum transfer dikirim. Pengajuan yang ditahan chargeback hanya dapat ditolak untuk rekonsiliasi.
                  </Typography>
                  <CustomSelect
                    size="small"
                    displayEmpty
                    value={statusRefund}
                    onChange={(e) => {
                      setStatusRefund(e.target.value);
                      setPageRefund(0);
                    }}
                    sx={{ minWidth: 210 }}
                  >
                    <MenuItem value="MENUNGGU_SUPER_ADMIN">Menunggu Super Admin</MenuItem>
                    <MenuItem value="DIPROSES">Sedang Diproses Bank/PG</MenuItem>
                    <MenuItem value="">Semua Status</MenuItem>
                    <MenuItem value="SELESAI">Selesai</MenuItem>
                    <MenuItem value="DITOLAK">Ditolak</MenuItem>
                    <MenuItem value="GAGAL">Gagal Transfer</MenuItem>
                  </CustomSelect>
                </div>

                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Waktu / Kode</TableCell>
                        <TableCell>Sekolah & Murid</TableCell>
                        <TableCell>Perbandingan Nama (Wali vs Rekening)</TableCell>
                        <TableCell align="right">Nominal / Bersih</TableCell>
                        <TableCell align="center">Status</TableCell>
                        <TableCell align="center">Aksi</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {refundQuery.isLoading ? (
                        <TableRow><TableCell colSpan={6} align="center" sx={{ py: 4 }}><CircularProgress size={26} /></TableCell></TableRow>
                      ) : refundQuery.isError ? (
                        <BarisGalatTabel
                          colSpan={6}
                          error={refundQuery.error}
                          fallback="Gagal memuat antrean pengembalian saldo murid."
                          onCobaLagi={() => refundQuery.refetch()}
                        />
                      ) : daftarRefund.length === 0 ? (
                        <TableRow><TableCell colSpan={6} align="center" sx={{ py: 4 }}><Typography color="text.secondary">Tidak ada antrean pengembalian saldo.</Typography></TableCell></TableRow>
                      ) : (
                        daftarRefund.map((item) => {
                          const st = metaStatusPengembalian(item.status);
                          return (
                            <TableRow key={item.id} hover>
                              <TableCell>
                                <Typography variant="body2" fontWeight={600}>{item.kode_pengembalian}</Typography>
                                <Typography variant="caption" color="text.secondary">{formatWaktu(item.dibuat_pada, 'Asia/Jakarta')}</Typography>
                              </TableCell>
                              <TableCell>
                                <Typography variant="body2" fontWeight={600}>{item.sekolah?.nama || `Sekolah #${item.sekolah_id}`}</Typography>
                                <Typography variant="caption" color="text.secondary" display="block">{item.siswa?.nama || '-'} ({labelStatusMurid(item.siswa?.status)})</Typography>
                                {item.jenis_pengembalian === 'CAIR_TABUNGAN_SEMESTER' && (
                                  <Chip size="small" label="Tabungan Akhir Semester" color="info" variant="outlined" sx={{ mt: 0.5 }} />
                                )}
                              </TableCell>
                              <TableCell>
                                <Typography variant="body2">Akun Wali: <b>{item.nama_pemohon_snapshot}</b></Typography>
                                <Typography variant="body2">Rekening ({item.nama_bank} {item.nomor_rekening}): <b>{item.nama_pemilik_rekening}</b></Typography>
                                {item.ditahan_chargeback && (
                                  <Typography variant="caption" color="error.main" display="block">
                                    {item.alasan_tahan_chargeback || 'Ditahan karena chargeback top-up pada dompet.'}
                                  </Typography>
                                )}
                              </TableCell>
                              <TableCell align="right">
                                <Typography variant="body2" fontWeight={700}>{formatRupiah(item.nominal)}</Typography>
                                <Typography variant="caption" color="text.secondary">Bersih {formatRupiah(item.nominal_diterima)}</Typography>
                              </TableCell>
                              <TableCell align="center">
                                <Stack spacing={0.5} alignItems="center">
                                  <Chip size="small" label={st.label} color={st.color} />
                                  {item.ditahan_chargeback && <Chip size="small" label="Ditahan Chargeback" color="error" variant="outlined" />}
                                  {item.tahap_pg && !(item.ditahan_chargeback && item.tahap_pg === 'DITAHAN_CHARGEBACK') && (
                                    <Typography variant="caption" color="text.secondary">{labelTahapPg(item.tahap_pg)}</Typography>
                                  )}
                                </Stack>
                              </TableCell>
                              <TableCell align="center">
                                {item.status === 'MENUNGGU_SUPER_ADMIN' ? (
                                  <Stack direction="row" spacing={1} justifyContent="center">
                                    <Button
                                      size="small"
                                      variant="contained"
                                      color="success"
                                      disabled={sibuk || Boolean(item.ditahan_chargeback)}
                                      onClick={() => keputusanRefundMutation.mutate({ id: item.id, payload: { keputusan: 'SETUJUI' } })}
                                    >
                                      Setujui & Cairkan
                                    </Button>
                                    <Button
                                      size="small"
                                      variant="outlined"
                                      color="error"
                                      disabled={sibuk}
                                      onClick={() => {
                                        setDialogTolak({ jenis: 'refund', id: item.id });
                                        setAlasanTolak('');
                                        setDialogError('');
                                        setDialogTakPasti('');
                                      }}
                                    >
                                      Tolak
                                    </Button>
                                  </Stack>
                                ) : item.status === 'DIPROSES' ? (
                                  <Button
                                    size="small"
                                    variant="outlined"
                                    disabled={sibuk}
                                    onClick={() => bukaManual('refund', item, item.kode_pengembalian)}
                                  >
                                    Selesaikan Manual
                                  </Button>
                                ) : (
                                  <Typography variant="caption" color="text.secondary">{item.bukti_manual || item.referensi_eksternal || item.alasan_tolak || 'Final'}</Typography>
                                )}
                              </TableCell>
                            </TableRow>
                          );
                        })
                      )}
                    </TableBody>
                    <TableFooter>
                      <TableRow>
                        <TablePagination
                          rowsPerPageOptions={[10, 20, 50]}
                          colSpan={6}
                          count={totalRefund}
                          rowsPerPage={rowsRefund}
                          page={pageRefund}
                          onPageChange={(_, p) => setPageRefund(p)}
                          onRowsPerPageChange={(e) => {
                            setRowsRefund(parseInt(e.target.value, 10));
                            setPageRefund(0);
                          }}
                          ActionsComponent={TablePaginationActions}
                        />
                      </TableRow>
                    </TableFooter>
                  </Table>
                </TableContainer>
              </Stack>
            )}

            {tab === 2 && (
              <Stack spacing={2}>
                <div className="ktn-bilah" style={{ marginBottom: 0 }}>
                  <Typography variant="body2" color="text.secondary" sx={{ flex: '1 1 360px' }}>
                    Antrean pembayaran top-up VA/QRIS yang diterima sesudah murid lulus/pindah atau dompet dinonaktifkan. Catat bukti pengembalian sesudah dana dikembalikan ke pembayar.
                  </Typography>
                  <CustomSelect
                    size="small"
                    displayEmpty
                    value={statusPerluRefund}
                    onChange={(e) => {
                      setStatusPerluRefund(e.target.value);
                      setPagePerluRefund(0);
                    }}
                    sx={{ minWidth: 210 }}
                  >
                    <MenuItem value="PERLU_REFUND">Menunggu Pengembalian</MenuItem>
                    <MenuItem value="DIKEMBALIKAN">Sudah Dikembalikan</MenuItem>
                  </CustomSelect>
                </div>

                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Waktu / Kode Tagihan</TableCell>
                        <TableCell>Sekolah & Murid</TableCell>
                        <TableCell>Wali Pembayar & Alasan</TableCell>
                        <TableCell align="right">Total Bayar / Nominal</TableCell>
                        <TableCell align="center">Status</TableCell>
                        <TableCell align="center">Aksi</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {perluRefundQuery.isLoading ? (
                        <TableRow><TableCell colSpan={6} align="center" sx={{ py: 4 }}><CircularProgress size={26} /></TableCell></TableRow>
                      ) : perluRefundQuery.isError ? (
                        <BarisGalatTabel
                          colSpan={6}
                          error={perluRefundQuery.error}
                          fallback="Gagal memuat antrean dana isi saldo yang perlu dikembalikan."
                          onCobaLagi={() => perluRefundQuery.refetch()}
                        />
                      ) : daftarPerluRefund.length === 0 ? (
                        <TableRow><TableCell colSpan={6} align="center" sx={{ py: 4 }}><Typography color="text.secondary">Tidak ada dana top-up dalam antrean ini.</Typography></TableCell></TableRow>
                      ) : (
                        daftarPerluRefund.map((item) => (
                          <TableRow key={item.id} hover>
                            <TableCell>
                              <Typography variant="body2" fontWeight={600}>{item.kode_tagihan}</Typography>
                              <Typography variant="caption" color="text.secondary">{formatWaktu(item.dibayar_pada || item.dibuat_pada, 'Asia/Jakarta')}</Typography>
                            </TableCell>
                            <TableCell>
                              <Typography variant="body2" fontWeight={600}>{item.nama_sekolah || `Sekolah #${item.sekolah_id}`}</Typography>
                              <Typography variant="caption" color="text.secondary">{item.nama_siswa || '-'} ({labelStatusMurid(item.status_siswa)})</Typography>
                            </TableCell>
                            <TableCell>
                              <Typography variant="body2">{item.nama_wali || '-'}</Typography>
                              <Typography variant="caption" color="text.secondary">{item.alasan_gagal || '-'}</Typography>
                            </TableCell>
                            <TableCell align="right">
                              <Typography variant="body2" fontWeight={700}>
                                {formatRupiah(item.total_bayar ?? (Number(item.nominal || 0) + Number(item.biaya_layanan || 0)))}
                              </Typography>
                              <Typography variant="caption" color="text.secondary" display="block">
                                {Number(item.biaya_layanan) > 0
                                  ? `Nominal ${formatRupiah(item.nominal)} + biaya ${formatRupiah(item.biaya_layanan)}`
                                  : `Nominal ${formatRupiah(item.nominal)}`}
                              </Typography>
                            </TableCell>
                            <TableCell align="center">
                              <Chip
                                size="small"
                                label={item.status === 'DIKEMBALIKAN' ? 'Dikembalikan' : 'Perlu Pengembalian'}
                                color={item.status === 'DIKEMBALIKAN' ? 'success' : 'warning'}
                              />
                            </TableCell>
                            <TableCell align="center">
                              {item.status === 'PERLU_REFUND' ? (
                                <Button
                                  size="small"
                                  variant="contained"
                                  disabled={sibuk}
                                  onClick={() => {
                                    setDialogPerluRefund(item);
                                    setBuktiPerluRefund('');
                                    setCatatanPerluRefund('');
                                    setDialogError('');
                                    setDialogTakPasti('');
                                  }}
                                >
                                  Catat Dikembalikan
                                </Button>
                              ) : (
                                <Typography variant="caption" color="text.secondary">{item.bukti_pengembalian || 'Selesai'}</Typography>
                              )}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                    <TableFooter>
                      <TableRow>
                        <TablePagination
                          rowsPerPageOptions={[10, 20, 50]}
                          colSpan={6}
                          count={totalPerluRefund}
                          rowsPerPage={rowsPerluRefund}
                          page={pagePerluRefund}
                          onPageChange={(_, p) => setPagePerluRefund(p)}
                          onRowsPerPageChange={(e) => {
                            setRowsPerluRefund(parseInt(e.target.value, 10));
                            setPagePerluRefund(0);
                          }}
                          ActionsComponent={TablePaginationActions}
                        />
                      </TableRow>
                    </TableFooter>
                  </Table>
                </TableContainer>
              </Stack>
            )}

            {tab === 3 && (
              <Stack spacing={2}>
                <Typography variant="body2" color="text.secondary">
                  Murid lulus/pindah dengan sisa saldo sama dengan atau di bawah biaya transfer ({formatRupiah(biayaTransferKecil)}) dibayarkan tunai oleh sekolah dan penutupannya dicatat oleh Super Admin.
                </Typography>

                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Sekolah</TableCell>
                        <TableCell>Murid & Status</TableCell>
                        <TableCell align="right">Sisa Saldo</TableCell>
                        <TableCell align="center">Aksi</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {saldoKecilQuery.isLoading ? (
                        <TableRow><TableCell colSpan={4} align="center" sx={{ py: 4 }}><CircularProgress size={26} /></TableCell></TableRow>
                      ) : saldoKecilQuery.isError ? (
                        <BarisGalatTabel
                          colSpan={4}
                          error={saldoKecilQuery.error}
                          fallback="Gagal memuat daftar saldo kecil murid lulus/pindah."
                          onCobaLagi={() => saldoKecilQuery.refetch()}
                        />
                      ) : daftarSaldoKecil.length === 0 ? (
                        <TableRow><TableCell colSpan={4} align="center" sx={{ py: 4 }}><Typography color="text.secondary">Tidak ada murid lulus/pindah dengan saldo kecil yang menunggu penutupan tunai.</Typography></TableCell></TableRow>
                      ) : (
                        daftarSaldoKecil.map((item) => (
                          <TableRow key={item.siswa_id} hover>
                            <TableCell>{item.nama_sekolah || `Sekolah #${item.sekolah_id}`}</TableCell>
                            <TableCell>
                              <Typography variant="body2" fontWeight={600}>{item.nama_siswa}</Typography>
                              <Typography variant="caption" color="text.secondary">{`${labelStatusMurid(item.status)}${item.nis ? ` · NISN ${item.nis}` : ''}`}</Typography>
                            </TableCell>
                            <TableCell align="right">
                              <Typography variant="body2" fontWeight={700}>{formatRupiah(item.saldo)}</Typography>
                            </TableCell>
                            <TableCell align="center">
                              <Button
                                size="small"
                                variant="contained"
                                disabled={sibuk}
                                onClick={() => {
                                  setDialogTunaiKecil(item);
                                  setBuktiTunaiKecil('');
                                  setCatatanTunaiKecil('');
                                  setDialogError('');
                                  setDialogTakPasti('');
                                }}
                              >
                                Catat Penutupan Tunai
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Stack>
            )}
            {tab === 4 && (
              <Stack spacing={2}>
                <div className="ktn-bilah" style={{ marginBottom: 0 }}>
                  <Typography variant="body2" color="text.secondary" sx={{ flex: '1 1 360px' }}>
                    Pencairan dana kegiatan resmi sekolah (Study Tour / Kas Kelas) hanya dikirim ke rekening resmi sekolah sesudah diverifikasi Super Admin.
                  </Typography>
                  <CustomSelect
                    size="small"
                    displayEmpty
                    value={statusKegiatan}
                    onChange={(e) => setStatusKegiatan(e.target.value)}
                    sx={{ minWidth: 210 }}
                  >
                    <MenuItem value="MENUNGGU_SUPER_ADMIN">Menunggu Super Admin</MenuItem>
                    <MenuItem value="">Semua Status</MenuItem>
                    <MenuItem value="SELESAI">Selesai</MenuItem>
                    <MenuItem value="DITOLAK">Ditolak</MenuItem>
                  </CustomSelect>
                </div>

                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Waktu / Kode</TableCell>
                        <TableCell>Sekolah & Kegiatan</TableCell>
                        <TableCell>Rekening Resmi Sekolah</TableCell>
                        <TableCell align="right">Nominal</TableCell>
                        <TableCell align="center">Status</TableCell>
                        <TableCell align="center">Aksi</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {pencairanKegiatanQuery.isLoading ? (
                        <TableRow><TableCell colSpan={6} align="center" sx={{ py: 4 }}><CircularProgress size={26} /></TableCell></TableRow>
                      ) : pencairanKegiatanQuery.isError ? (
                        <BarisGalatTabel
                          colSpan={6}
                          error={pencairanKegiatanQuery.error}
                          fallback="Gagal memuat antrean pencairan kegiatan sekolah."
                          onCobaLagi={() => pencairanKegiatanQuery.refetch()}
                        />
                      ) : daftarPencairanKegiatan.length === 0 ? (
                        <TableRow><TableCell colSpan={6} align="center" sx={{ py: 4 }}><Typography color="text.secondary">Tidak ada antrean pencairan kegiatan sekolah.</Typography></TableCell></TableRow>
                      ) : (
                        daftarPencairanKegiatan.map((item) => (
                          <TableRow key={item.id} hover>
                            <TableCell>
                              <Typography variant="body2" fontWeight={600}>{item.kode_pencairan}</Typography>
                              <Typography variant="caption" color="text.secondary">{formatWaktu(item.dibuat_pada, 'Asia/Jakarta')}</Typography>
                            </TableCell>
                            <TableCell>
                              <Typography variant="body2" fontWeight={600}>{item.nama_sekolah || `Sekolah #${item.sekolah_id}`}</Typography>
                              <Typography variant="caption" color="text.secondary">{item.nama_kegiatan || `Kegiatan #${item.kegiatan_id}`}</Typography>
                            </TableCell>
                            <TableCell>
                              <Typography variant="body2">{item.nama_bank} · {item.nomor_rekening}</Typography>
                              <Typography variant="caption" color="text.secondary">a.n. {item.nama_pemilik_rekening}</Typography>
                            </TableCell>
                            <TableCell align="right">
                              <Typography variant="body2" fontWeight={700}>{formatRupiah(item.nominal)}</Typography>
                            </TableCell>
                            <TableCell align="center">
                              <Chip
                                size="small"
                                label={item.status === 'SELESAI' ? 'Selesai' : item.status === 'DITOLAK' ? 'Ditolak' : 'Menunggu Super Admin'}
                                color={item.status === 'SELESAI' ? 'success' : item.status === 'DITOLAK' ? 'error' : 'warning'}
                              />
                            </TableCell>
                            <TableCell align="center">
                              {item.status === 'MENUNGGU_SUPER_ADMIN' ? (
                                <Stack direction="row" spacing={1} justifyContent="center">
                                  <Button
                                    size="small"
                                    variant="contained"
                                    color="success"
                                    disabled={sibuk}
                                    onClick={() => {
                                      setDialogSetujuiKegiatan(item);
                                      setBuktiKegiatan('');
                                      setDialogError('');
                                      setDialogTakPasti('');
                                    }}
                                  >
                                    Setujui
                                  </Button>
                                  <Button
                                    size="small"
                                    variant="outlined"
                                    color="error"
                                    disabled={sibuk}
                                    onClick={() => {
                                      setDialogTolak({ jenis: 'kegiatan', id: item.id });
                                      setAlasanTolak('');
                                      setDialogError('');
                                      setDialogTakPasti('');
                                    }}
                                  >
                                    Tolak
                                  </Button>
                                </Stack>
                              ) : (
                                <Typography variant="caption" color="text.secondary">{item.bukti_transfer || item.alasan_tolak || 'Final'}</Typography>
                              )}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Stack>
            )}
          </section>
        </div>
      </Bingkai>

      <Dialog open={Boolean(dialogTolak)} onClose={() => { if (!sibuk) { setDialogTolak(null); setDialogError(''); setDialogTakPasti(''); } }} maxWidth="xs" fullWidth>
        <DialogTitle>Tolak Pengajuan</DialogTitle>
        <DialogContent>
          {dialogTakPasti && <Alert severity="warning" sx={{ mb: 1.5 }}>{dialogTakPasti}</Alert>}
          {dialogError && <Alert severity="error" sx={{ mb: 1.5 }}>{dialogError}</Alert>}
          <TextField
            autoFocus
            margin="dense"
            label="Alasan Penolakan"
            fullWidth
            multiline
            rows={3}
            value={alasanTolak}
            onChange={(e) => setAlasanTolak(e.target.value)}
            helperText="Minimal 5 karakter. Saldo otomatis dikembalikan ke dompet/kantin."
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setDialogTolak(null); setDialogError(''); setDialogTakPasti(''); }} disabled={sibuk}>Batal</Button>
          <Button
            color="error"
            variant="contained"
            disabled={sibuk || alasanTolak.trim().length < 5}
            onClick={() => {
              if (!dialogTolak) return;
              setDialogError('');
              setDialogTakPasti('');
              const payload = { keputusan: 'TOLAK', alasan_tolak: alasanTolak.trim() };
              if (dialogTolak.jenis === 'pencairan') {
                keputusanPencairanMutation.mutate({ id: dialogTolak.id, payload });
              } else if (dialogTolak.jenis === 'kegiatan') {
                keputusanKegiatanMutation.mutate({ id: dialogTolak.id, payload });
              } else {
                keputusanRefundMutation.mutate({ id: dialogTolak.id, payload });
              }
            }}
          >
            Tolak & Pulihkan Saldo
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(dialogManual)} onClose={() => { if (!sibuk) { setDialogManual(null); setDialogError(''); setDialogTakPasti(''); } }} maxWidth="xs" fullWidth>
        <DialogTitle>Penyelesaian Manual Berbukti ({dialogManual?.kode})</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {dialogTakPasti && <Alert severity="warning">{dialogTakPasti}</Alert>}
            {dialogError && <Alert severity="error">{dialogError}</Alert>}
            <CustomSelect size="small" value={keputusanManual} onChange={(e) => { setKeputusanManual(e.target.value); setDibayarDiLuar(false); }}>
              <MenuItem value="SELESAI">Tandai selesai (Dana sudah terkirim ke rekening tujuan)</MenuItem>
              <MenuItem value="GAGAL">Tandai gagal (Dana tidak terkirim, pulihkan saldo)</MenuItem>
            </CustomSelect>
            <TextField
              label="Nomor Referensi Penyedia / IRIS (opsional)"
              fullWidth
              disabled={Boolean(dialogManual?.referensiSaatIni)}
              inputProps={{ maxLength: 100 }}
              error={
                !dialogManual?.referensiSaatIni &&
                referensiManual.trim().length > 0 &&
                (referensiManual.trim().length < 3 || referensiManual.trim().length > 100)
              }
              value={referensiManual}
              onChange={(e) => { setReferensiManual(e.target.value); setDibayarDiLuar(false); }}
              helperText={
                dialogManual?.referensiSaatIni
                  ? 'Nomor referensi penyedia sudah tersimpan dan dikunci agar tidak tertimpa.'
                  : 'Opsional (3 sampai 100 karakter). Untuk baris tanpa referensi tersimpan, masukkan reference_no dari dashboard IRIS.'
              }
            />
            <TextField
              label="Nomor Bukti / Catatan Verifikasi"
              fullWidth
              inputProps={{ maxLength: 150 }}
              value={buktiManual}
              onChange={(e) => setBuktiManual(e.target.value)}
              helperText="Wajib diisi (3 sampai 150 karakter, mis. nomor mutasi bank). Terpisah dari nomor referensi penyedia."
            />
            {wajibPernyataan && (
              <FormControlLabel
                control={<Checkbox checked={dibayarDiLuar} onChange={(e) => setDibayarDiLuar(e.target.checked)} />}
                label="Saya sudah memeriksa dasbor penyedia: transfer ini tidak ada di sana, dan dananya sudah dikirim ke rekening tujuan di luar penyedia. Pernyataan ini dicatat."
              />
            )}
            <TextField
              label="Catatan (opsional)"
              fullWidth
              multiline
              rows={2}
              inputProps={{ maxLength: 500 }}
              value={catatanManual}
              onChange={(e) => setCatatanManual(e.target.value)}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setDialogManual(null); setDialogError(''); setDialogTakPasti(''); }} disabled={sibuk}>Batal</Button>
          <Button
            variant="contained"
            disabled={
              sibuk ||
              buktiManual.trim().length < 3 ||
              buktiManual.trim().length > 150 ||
              (wajibPernyataan && !dibayarDiLuar) ||
              (!dialogManual?.referensiSaatIni &&
                referensiManual.trim().length > 0 &&
                (referensiManual.trim().length < 3 || referensiManual.trim().length > 100))
            }
            onClick={() => {
              if (!dialogManual) return;
              setDialogError('');
              setDialogTakPasti('');
              const refBaru = dialogManual.referensiSaatIni ? '' : referensiManual.trim();
              const payload = {
                keputusan: keputusanManual,
                bukti_manual: buktiManual.trim(),
                ...(refBaru ? { referensi_eksternal: refBaru } : {}),
                ...(wajibPernyataan && dibayarDiLuar ? { dibayar_di_luar_penyedia: true } : {}),
                ...(catatanManual.trim() ? { catatan: catatanManual.trim() } : {}),
              };
              if (dialogManual.jenis === 'pencairan') {
                manualPencairanMutation.mutate({ id: dialogManual.id, payload });
              } else {
                manualRefundMutation.mutate({ id: dialogManual.id, payload });
              }
            }}
          >
            Simpan Keputusan Manual
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(dialogPerluRefund)} onClose={() => { if (!sibuk) { setDialogPerluRefund(null); setDialogError(''); setDialogTakPasti(''); } }} maxWidth="xs" fullWidth>
        <DialogTitle>Catat Pengembalian Dana Top-Up</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {dialogTakPasti && <Alert severity="warning">{dialogTakPasti}</Alert>}
            {dialogError && <Alert severity="error">{dialogError}</Alert>}
            <Typography variant="body2">
              {dialogPerluRefund
                ? `${dialogPerluRefund.kode_tagihan} · Total bayar ${formatRupiah(
                    dialogPerluRefund.total_bayar ??
                      (Number(dialogPerluRefund.nominal || 0) + Number(dialogPerluRefund.biaya_layanan || 0)),
                  )} (nominal ${formatRupiah(dialogPerluRefund.nominal)}${
                    Number(dialogPerluRefund.biaya_layanan) > 0
                      ? ` + biaya ${formatRupiah(dialogPerluRefund.biaya_layanan)}`
                      : ''
                  })`
                : ''}
            </Typography>
            <TextField
              autoFocus
              label="Bukti / Referensi Pengembalian"
              fullWidth
              value={buktiPerluRefund}
              onChange={(e) => setBuktiPerluRefund(e.target.value)}
              helperText="Wajib diisi (minimal 3 karakter, mis. nomor bukti transfer/refund PG)."
            />
            <TextField
              label="Catatan Penyelesaian (opsional)"
              fullWidth
              multiline
              rows={2}
              value={catatanPerluRefund}
              onChange={(e) => setCatatanPerluRefund(e.target.value)}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setDialogPerluRefund(null); setDialogError(''); setDialogTakPasti(''); }} disabled={sibuk}>Batal</Button>
          <Button
            variant="contained"
            color="success"
            disabled={sibuk || buktiPerluRefund.trim().length < 3}
            onClick={() => {
              if (!dialogPerluRefund) return;
              setDialogError('');
              setDialogTakPasti('');
              selesaikanPerluRefundMutation.mutate({
                id: dialogPerluRefund.id,
                payload: {
                  bukti_pengembalian: buktiPerluRefund.trim(),
                  ...(catatanPerluRefund.trim() ? { catatan_penyelesaian: catatanPerluRefund.trim() } : {}),
                },
              });
            }}
          >
            Tandai Dikembalikan
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={Boolean(dialogSetujuiKegiatan)}
        onClose={() => { if (!sibuk) { setDialogSetujuiKegiatan(null); setDialogError(''); setDialogTakPasti(''); } }}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Setujui Pencairan Kegiatan Sekolah</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ mt: 1 }}>
            {dialogTakPasti && <Alert severity="warning">{dialogTakPasti}</Alert>}
            {dialogError && <Alert severity="error">{dialogError}</Alert>}
            <Typography variant="body2">
              {dialogSetujuiKegiatan
                ? `${dialogSetujuiKegiatan.nama_kegiatan || dialogSetujuiKegiatan.kode_pencairan} · ${formatRupiah(dialogSetujuiKegiatan.nominal)} ke ${dialogSetujuiKegiatan.nama_bank} ${dialogSetujuiKegiatan.nomor_rekening} (a.n. ${dialogSetujuiKegiatan.nama_pemilik_rekening})`
                : ''}
            </Typography>
            <TextField
              autoFocus
              label="Nomor Bukti Transfer ke Rekening Sekolah"
              fullWidth
              inputProps={{ maxLength: 150 }}
              value={buktiKegiatan}
              onChange={(e) => setBuktiKegiatan(e.target.value)}
              helperText="Wajib diisi (3 sampai 150 karakter)."
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setDialogSetujuiKegiatan(null); setDialogError(''); setDialogTakPasti(''); }} disabled={sibuk}>
            Batal
          </Button>
          <Button
            variant="contained"
            color="success"
            disabled={sibuk}
            onClick={() => {
              if (!dialogSetujuiKegiatan) return;
              const err = validasiPutuskanPencairanKegiatan({ keputusan: 'SETUJUI', bukti_transfer: buktiKegiatan });
              if (err) {
                setDialogError(err);
                return;
              }
              setDialogError('');
              setDialogTakPasti('');
              keputusanKegiatanMutation.mutate({
                id: dialogSetujuiKegiatan.id,
                payload: { keputusan: 'SETUJUI', bukti_transfer: buktiKegiatan.trim() },
              });
            }}
          >
            Simpan & Selesaikan
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(dialogTunaiKecil)} onClose={() => { if (!sibuk) { setDialogTunaiKecil(null); setDialogError(''); setDialogTakPasti(''); } }} maxWidth="xs" fullWidth>
        <DialogTitle>Catat Penutupan Tunai Saldo Kecil</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {dialogTakPasti && <Alert severity="warning">{dialogTakPasti}</Alert>}
            {dialogError && <Alert severity="error">{dialogError}</Alert>}
            <Typography variant="body2">
              {dialogTunaiKecil ? `${dialogTunaiKecil.nama_siswa} · ${formatRupiah(dialogTunaiKecil.saldo)}` : ''}
            </Typography>
            <TextField
              autoFocus
              label="Nomor Kwitansi / Bukti Penyerahan Tunai"
              fullWidth
              value={buktiTunaiKecil}
              onChange={(e) => setBuktiTunaiKecil(e.target.value)}
              helperText="Wajib diisi (minimal 3 karakter); huruf besar dan kecil dianggap sama. Saldo murid akan ditutup menjadi Rp0."
            />
            <TextField
              label="Catatan (opsional)"
              fullWidth
              multiline
              rows={2}
              value={catatanTunaiKecil}
              onChange={(e) => setCatatanTunaiKecil(e.target.value)}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setDialogTunaiKecil(null); setDialogError(''); setDialogTakPasti(''); }} disabled={sibuk}>Batal</Button>
          <Button
            variant="contained"
            color="success"
            disabled={sibuk || buktiTunaiKecil.trim().length < 3}
            onClick={() => {
              if (!dialogTunaiKecil) return;
              setDialogError('');
              setDialogTakPasti('');
              setErrorMsg('');
              catatTunaiKecilMutation.mutate({
                siswa_id: dialogTunaiKecil.siswa_id,
                // Saldo yang dilihat petugas; server menolak bila saldonya sudah berubah.
                saldo_dikonfirmasi: Number(dialogTunaiKecil.saldo),
                bukti_penyerahan: buktiTunaiKecil.trim(),
                ...(catatanTunaiKecil.trim() ? { catatan: catatanTunaiKecil.trim() } : {}),
              });
            }}
          >
            Catat & Tutup Saldo
          </Button>
        </DialogActions>
      </Dialog>
    </PageContainer>
  );
};

export default PersetujuanKantinPage;
