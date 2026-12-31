import { useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableFooter,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { IconAlertTriangle, IconCheck, IconDownload, IconEdit } from '@tabler/icons-react';
import { unduhCsvKantin } from 'src/apps/admin-kantin/eksporCsvKantin';
import Alerts from 'src/components/alerts/Alerts';
import PageContainer from 'src/components/container/PageContainer';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import TablePaginationActions from 'src/components/table-pagination-actions/TablePaginationActions';
import Bingkai from 'src/components/ui/Bingkai';
import KepalaHalaman from 'src/components/ui/KepalaHalaman';
import KartuAngka from 'src/components/ui/KartuAngka';
import { TombolTambah } from 'src/apps/admin-sekolah/data-sekolah/bagian';
import 'src/apps/admin-kantin/kantinDesain.css';
import usePesanUang from 'src/apps/admin-kantin/usePesanUang';
import PeringatanTercatat from 'src/apps/admin-kantin/PeringatanTercatat';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import {
  ambilDaftarPencairanSekolah,
  ambilDaftarPengembalianSekolah,
  ambilDaftarRekeningSekolah,
  ambilDaftarUnitKantin,
  ambilPengaturanKantinSekolah,
  ambilRekonsiliasiSekolah,
  buatPencairanSekolah,
  putuskanRekeningSekolah,
  simpanPengaturanKantinSekolah,
  ubahStatusPencairanSekolah,
} from 'src/apps/admin-sekolah/kantin/api';
import {
  KUNCI_KANTIN_SEKOLAH,
  formatRupiah,
  formatWaktu,
  labelStatusMurid,
  metaStatusPencairan,
  pesanGalatKantin,
} from 'src/apps/admin-sekolah/kantin/kantinSekolah';
import { metaStatusPengembalian, metaStatusRekening } from 'src/apps/admin-kantin/kantin';
import {
  BuatPencairanDialog,
  UbahStatusPencairanDialog,
} from 'src/apps/admin-sekolah/kantin/keuangan/PencairanDialogs';
import ProgramKegiatanSekolahSection from 'src/apps/admin-sekolah/kantin/keuangan/ProgramKegiatanSekolahSection';
import { validasiAmbangSaldoMenipis, validasiPengaturanJendelaTabungan } from 'src/apps/murid-edupay/aturanEdupayMurid';
import useKirimSekali from 'src/apps/admin-kantin/useKirimSekali';
import DialogSudahBerhasil from 'src/apps/admin-kantin/DialogSudahBerhasil';
import useMutasiUang from 'src/apps/admin-kantin/useMutasiUang';
import { PESAN_SUDAH_TERCATAT, lingkupPencairan, penandaPencairan, sasaranPencairan } from 'src/apps/admin-kantin/kunciKirim';
import { ISI_SALDO_DARING_DIRILIS } from 'src/apps/admin-kantin/isiSaldoDaring';
import { OPSI_MUTASI_TANPA_JEDA, klasifikasiHasilTidakPasti } from 'src/utils/hasilTidakPasti';
import { jagaMutasiSesi } from 'src/utils/cacheSesi';

const KOLOM_PENCAIRAN = 9;

/** `isiSaldoDaring` hanya diisi uji; halaman selalu mengikuti sakelarnya. */
const KeuanganSekolahPage = ({ isiSaldoDaring = ISI_SALDO_DARING_DIRILIS }) => {
  const userId = useSelector((state) => state.user.userId);
  const timeZone = useSchoolTimezone();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [pageRekening, setPageRekening] = useState(0);
  const [rowsPerPageRekening, setRowsPerPageRekening] = useState(10);
  const [pageRefund, setPageRefund] = useState(0);
  const [rowsPerPageRefund, setRowsPerPageRefund] = useState(10);
  const [kantinFilter, setKantinFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const { success, setSuccess, error, setError, tercatat, setTercatat, kunci: kunciPesan } = usePesanUang();
  const [pesanTakPasti, setPesanTakPasti] = useState('');
  const [errorDialog, setErrorDialog] = useState('');
  const [warningDialog, setWarningDialog] = useState('');
  const [dialogBuat, setDialogBuat] = useState({ buka: false, kantinId: null });
  const [targetStatus, setTargetStatus] = useState(null);
  const [tolakRekeningTarget, setTolakRekeningTarget] = useState(null);
  const [alasanTolakRek, setAlasanTolakRek] = useState('');
  const [dialogTolakError, setDialogTolakError] = useState('');
  const [dialogTolakTakPasti, setDialogTolakTakPasti] = useState('');

  const unitQuery = useQuery({
    queryKey: [KUNCI_KANTIN_SEKOLAH.unit, userId, 'keuangan-daftar'],
    queryFn: () => ambilDaftarUnitKantin({ page: 1, limit: 100 }),
  });

  const rekonQuery = useQuery({
    queryKey: [KUNCI_KANTIN_SEKOLAH.rekonsiliasi, userId],
    queryFn: ambilRekonsiliasiSekolah,
  });

  const pengaturanQuery = useQuery({
    queryKey: [KUNCI_KANTIN_SEKOLAH.pengaturan, userId],
    queryFn: ambilPengaturanKantinSekolah,
  });

  const rekeningSekolahQuery = useQuery({
    queryKey: [KUNCI_KANTIN_SEKOLAH.pencairan, userId, 'rekening-sekolah', pageRekening, rowsPerPageRekening],
    queryFn: () => ambilDaftarRekeningSekolah({ page: pageRekening + 1, limit: rowsPerPageRekening }),
    placeholderData: keepPreviousData,
  });

  const refundSekolahQuery = useQuery({
    queryKey: [KUNCI_KANTIN_SEKOLAH.pencairan, userId, 'refund-sekolah', pageRefund, rowsPerPageRefund],
    queryFn: () => ambilDaftarPengembalianSekolah({ page: pageRefund + 1, limit: rowsPerPageRefund }),
    placeholderData: keepPreviousData,
  });

  const paramsQuery = {
    page: page + 1,
    limit: rowsPerPage,
    ...(kantinFilter ? { kantin_id: Number(kantinFilter) } : {}),
    ...(statusFilter ? { status: statusFilter } : {}),
  };

  const pencairanQuery = useQuery({
    queryKey: [KUNCI_KANTIN_SEKOLAH.pencairan, userId, paramsQuery],
    queryFn: () => ambilDaftarPencairanSekolah(paramsQuery),
    placeholderData: keepPreviousData,
  });

  const segarkanKeuangan = () => {
    queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN_SEKOLAH.pencairan, userId] });
    queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN_SEKOLAH.rekonsiliasi, userId] });
    queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN_SEKOLAH.unit, userId] });
    queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN_SEKOLAH.pengaturan, userId] });
  };

  const PESAN_KEUANGAN_BELUM_PASTI =
    'Hasil tindakan belum dapat dipastikan karena jawaban server tidak diterima. Data keuangan sudah disegarkan; periksa status terbaru sebelum mengulangi.';

  const pengaturanMutation = useKirimSekali({
    ...jagaMutasiSesi({
      ...OPSI_MUTASI_TANPA_JEDA,
      mutationFn: simpanPengaturanKantinSekolah,
      onSuccess: (res) => {
        segarkanKeuangan();
        setPesanTakPasti('');
        setError('');
        setSuccess(res?.msg || 'Pengaturan isi saldo tunai sekolah berhasil diperbarui.');
      },
      onError: (err) => {
        segarkanKeuangan();
        if (klasifikasiHasilTidakPasti(err).hasilTidakPasti) {
          setError('');
          setPesanTakPasti(PESAN_KEUANGAN_BELUM_PASTI);
          return;
        }
        setPesanTakPasti('');
        setError(pesanGalatKantin(err, 'Pengaturan kantin sekolah belum dapat diperbarui.'));
      },
    }),
    retry: false,
  });

  const buatMutation = useMutasiUang({
    jenis: 'pencairan',
    kirim: buatPencairanSekolah,
    sasaranDari: ({ kantinId, payload }) => sasaranPencairan(kantinId, payload),
    lingkupDari: ({ kantinId, payload }) => lingkupPencairan(kantinId, payload),
    penandaDari: (isi) => ({
      kunci: penandaPencairan(isi.kantinId), nilai: { lingkup: lingkupPencairan(isi.kantinId, isi.payload), isi },
    }),
    buktiDari: ({ payload }) => payload.referensi_eksternal,
    onDikirim: () => setTercatat(''),
    onBerhasil: (res, { sudahTercatat }) => {
      segarkanKeuangan();
      setErrorDialog('');
      setWarningDialog('');
      setPesanTakPasti('');
      setError('');
      if (sudahTercatat) setTercatat(PESAN_SUDAH_TERCATAT.pencairan);
      else setSuccess(res?.msg || 'Pencairan dana kantin berhasil dicatat.');
      setDialogBuat({ buka: false, kantinId: null });
    },
    onTidakBerjalan: (pesan) => {
      segarkanKeuangan();
      setError('');
      setErrorDialog(pesan);
    },
    onDitahan: () => {
      segarkanKeuangan();
      setError('');
      setErrorDialog('');
    },
    onGagal: (err, { belumPasti, pesan }) => {
      if (belumPasti) {
        segarkanKeuangan();
        setErrorDialog('');
        setError(pesan);
        return;
      }
      setErrorDialog(pesanGalatKantin(err, 'Pencairan dana kantin belum dapat dicatat.'));
    },
  });

  const ubahStatusMutation = useKirimSekali({
    ...jagaMutasiSesi({
      ...OPSI_MUTASI_TANPA_JEDA,
      mutationFn: ubahStatusPencairanSekolah,
      onSuccess: (res) => {
        segarkanKeuangan();
        setErrorDialog('');
        setWarningDialog('');
        setPesanTakPasti('');
        setError('');
        setSuccess(res?.msg || 'Status pencairan berhasil diperbarui.');
        setTargetStatus(null);
      },
      onError: (err) => {
        segarkanKeuangan();
        if (klasifikasiHasilTidakPasti(err).hasilTidakPasti) {
          setErrorDialog('');
          setWarningDialog(PESAN_KEUANGAN_BELUM_PASTI);
          setPesanTakPasti(PESAN_KEUANGAN_BELUM_PASTI);
          return;
        }
        setWarningDialog('');
        setErrorDialog(pesanGalatKantin(err, 'Status pencairan belum dapat diperbarui.'));
      },
    }),
    retry: false,
  });

  const putuskanRekeningMutation = useKirimSekali({
    ...jagaMutasiSesi({
      ...OPSI_MUTASI_TANPA_JEDA,
      mutationFn: putuskanRekeningSekolah,
      onSuccess: (res) => {
        segarkanKeuangan();
        setTolakRekeningTarget(null);
        setAlasanTolakRek('');
        setDialogTolakError('');
        setDialogTolakTakPasti('');
        setPesanTakPasti('');
        setError('');
        setSuccess(res?.msg || 'Keputusan rekening pedagang berhasil disimpan.');
      },
      onError: (err, variabel) => {
        segarkanKeuangan();
        const diDialogTolak = Boolean(tolakRekeningTarget) || variabel?.payload?.keputusan === 'TOLAK';
        if (klasifikasiHasilTidakPasti(err).hasilTidakPasti) {
          if (diDialogTolak) {
            setDialogTolakError('');
            setDialogTolakTakPasti(PESAN_KEUANGAN_BELUM_PASTI);
          } else {
            setError('');
          }
          setPesanTakPasti(PESAN_KEUANGAN_BELUM_PASTI);
          return;
        }
        const pesan = pesanGalatKantin(err, 'Keputusan rekening belum dapat diproses.');
        if (diDialogTolak) {
          setDialogTolakTakPasti('');
          setDialogTolakError(pesan);
        } else {
          setPesanTakPasti('');
          setError(pesan);
        }
      },
    }),
    retry: false,
  });

  const topupTunaiDitutup = pengaturanQuery.data?.topup_tunai_ditutup === true;
  const jendelaTabunganAktif = pengaturanQuery.data?.jendela_cair_tabungan_aktif === true;
  const ambangSaldoServer = pengaturanQuery.data?.ambang_saldo_menipis ?? 10000;
  const [catatanJendela, setCatatanJendela] = useState('');
  const [ambangInput, setAmbangInput] = useState('');
  // Selagi isi saldo daring belum dirilis, bagian ini hanya untuk membuka lagi isi saldo tunai yang terlanjur ditutup.
  const tampilPengaturanTunai = isiSaldoDaring || topupTunaiDitutup || pengaturanQuery.isError;
  const ubahTopupTunai = (ditutup) => {
    if (ditutup && !isiSaldoDaring) return;
    pengaturanMutation.mutate({ topup_tunai_ditutup: ditutup });
  };
  const ubahJendelaTabungan = (aktif) => {
    const galat = validasiPengaturanJendelaTabungan({ catatan: catatanJendela });
    if (galat) {
      setError(galat);
      return;
    }
    const teksCatatan = String(catatanJendela || pengaturanQuery.data?.jendela_cair_tabungan_catatan || '').trim();
    pengaturanMutation.mutate({
      jendela_cair_tabungan_aktif: aktif,
      ...(teksCatatan ? { jendela_cair_tabungan_catatan: teksCatatan } : {}),
    });
  };
  const simpanAmbangSaldo = () => {
    const nilai = ambangInput.trim();
    const galat = validasiAmbangSaldoMenipis(nilai);
    if (galat) {
      setError(galat);
      return;
    }
    pengaturanMutation.mutate({ ambang_saldo_menipis: Math.trunc(Number(nilai)) });
  };

  const unitList = unitQuery.data?.items || [];
  const rekeningItems = rekeningSekolahQuery.data?.items || [];
  const totalRekening = rekeningSekolahQuery.data?.pagination?.total ?? rekeningItems.length;
  const refundItems = refundSekolahQuery.data?.items || [];
  const totalRefund = refundSekolahQuery.data?.pagination?.total ?? refundItems.length;
  const rekon = rekonQuery.data;
  const rincianKantin = rekon?.rincian_kantin || [];
  const items = pencairanQuery.data?.items || [];
  const total = pencairanQuery.data?.pagination?.total ?? items.length;

  return (
    <PageContainer title="Pencairan & Rekonsiliasi Kantin" description="Audit rekening penampung dan settlement pencairan kantin">
      <Bingkai kelas="ktn">
        <div className="ktn-badan">
          <KepalaHalaman
            judul="Pencairan & Rekonsiliasi"
            sub={['Audit dana penampung sekolah, persetujuan rekening pedagang, dan riwayat pencairan kantin.']}
          >
            <TombolTambah
              label="Buat pencairan"
              onClick={() => {
                setErrorDialog('');
                setDialogBuat({ buka: true, kantinId: null });
              }}
            />
          </KepalaHalaman>

          <Alerts key={kunciPesan} error={error} success={success} />
          <PeringatanTercatat pesan={tercatat} onTutup={() => setTercatat('')} />
          {pesanTakPasti && (
            <Alert severity="warning" onClose={() => setPesanTakPasti('')}>
              {pesanTakPasti}
            </Alert>
          )}

          {/* Pengaturan Isi Saldo Tunai Per Sekolah */}
          {tampilPengaturanTunai && (
            <section className="ktn-kartu">
              <div className="ktn-kartu-judul">
                <div>
                  <h2>Pengaturan jalur isi saldo tunai</h2>
                  <p>
                    {isiSaldoDaring
                      ? 'Diatur khusus untuk sekolah ini. Isi saldo tunai wajib ditutup sebelum pedagang menarik dana mandiri via Payment Gateway.'
                      : 'Diatur khusus untuk sekolah ini. Buka lagi isi saldo tunai yang ditutup supaya saldo murid dapat diisi.'}
                  </p>
                </div>
                {!pengaturanQuery.isError && (
                  <FormControlLabel
                    control={(
                      <Switch
                        checked={topupTunaiDitutup}
                        disabled={pengaturanQuery.isLoading || !pengaturanQuery.isSuccess || pengaturanMutation.isPending}
                        onChange={(e) => ubahTopupTunai(e.target.checked)}
                      />
                    )}
                    label={
                      pengaturanQuery.isLoading
                        ? 'Memuat status...'
                        : topupTunaiDitutup
                          ? isiSaldoDaring ? 'Tunai Ditutup (PG Aktif)' : 'Tunai Ditutup'
                          : 'Tunai Masih Dibuka'
                    }
                  />
                )}
              </div>
              {pengaturanQuery.isError && (
                <Alert
                  severity="error"
                  action={(
                    <Button color="inherit" size="small" onClick={() => pengaturanQuery.refetch()}>
                      Coba lagi
                    </Button>
                  )}
                >
                  {pesanGalatKantin(pengaturanQuery.error, 'Gagal memuat pengaturan jalur isi saldo tunai sekolah.')}
                </Alert>
              )}
            </section>
          )}

          {/* Pengaturan Jendela Pencairan Tabungan Akhir Semester (Tahap 4) */}
          <section className="ktn-kartu">
            <div className="ktn-kartu-judul">
              <div>
                <h2>Jendela pencairan tabungan akhir semester</h2>
                <p>
                  Opsional per sekolah. Jika dibuka, wali utama murid aktif dapat mengajukan pencairan Saku Tabungan akhir semester ke rekening wali (tetap diverifikasi Super Admin).
                </p>
              </div>
              {!pengaturanQuery.isError && (
                <FormControlLabel
                  control={(
                    <Switch
                      checked={jendelaTabunganAktif}
                      disabled={pengaturanQuery.isLoading || !pengaturanQuery.isSuccess || pengaturanMutation.isPending}
                      onChange={(e) => ubahJendelaTabungan(e.target.checked)}
                    />
                  )}
                  label={
                    pengaturanQuery.isLoading
                      ? 'Memuat status...'
                      : jendelaTabunganAktif
                        ? 'Jendela Dibuka'
                        : 'Jendela Ditutup'
                  }
                />
              )}
            </div>
            {!pengaturanQuery.isError && (
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }} sx={{ mt: 1 }}>
                <TextField
                  size="small"
                  label="Catatan jendela pencairan (opsional)"
                  placeholder={pengaturanQuery.data?.jendela_cair_tabungan_catatan || 'Misal: Dibuka hingga akhir semester genap'}
                  value={catatanJendela}
                  onChange={(e) => setCatatanJendela(e.target.value)}
                  inputProps={{ maxLength: 300 }}
                  sx={{ flex: 1 }}
                />
                <Button
                  size="small"
                  variant="outlined"
                  disabled={pengaturanMutation.isPending || !catatanJendela.trim()}
                  onClick={() => ubahJendelaTabungan(jendelaTabunganAktif)}
                >
                  Simpan catatan
                </Button>
              </Stack>
            )}
            {!pengaturanQuery.isError && (
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }} sx={{ mt: 2 }}>
                <TextField
                  size="small"
                  label="Ambang pengingat saldo menipis ke wali (Rp, 0 = nonaktif)"
                  placeholder={`Saat ini: ${formatRupiah(ambangSaldoServer)}`}
                  value={ambangInput}
                  onChange={(e) => setAmbangInput(e.target.value.replace(/\D/g, '').slice(0, 7))}
                  inputProps={{ inputMode: 'numeric' }}
                  sx={{ flex: 1 }}
                />
                <Button
                  size="small"
                  variant="outlined"
                  disabled={pengaturanMutation.isPending || ambangInput.trim() === ''}
                  onClick={simpanAmbangSaldo}
                >
                  Simpan ambang
                </Button>
              </Stack>
            )}
          </section>

          {/* Program & Tagihan Kegiatan Resmi Sekolah (Tahap 3) */}
          <ProgramKegiatanSekolahSection
            userId={userId}
            timeZone={timeZone}
            onSukses={(pesan) => {
              setError('');
              setSuccess(pesan);
            }}
            onGalat={(pesan) => setError(pesan)}
            onSegarkanRekon={segarkanKeuangan}
          />

          {/* Rekonsiliasi Ledger Dana Penampung Sekolah */}
          <section className="ktn-kartu">
            <div className="ktn-kartu-judul">
              <div>
                <h2>Rekonsiliasi dana penampung kantin</h2>
                <p>Persamaan penampung: Total Saldo Dompet Murid + Total Saldo Mengendap Kantin = Total Top-Up − Koreksi Isi Saldo − Total Pengembalian Saldo + Pemulihan Pengembalian Saldo − Total Pencairan Aktif</p>
              </div>
              {rekon && (
                <Chip
                  icon={rekon.seimbang ? <IconCheck size={16} /> : <IconAlertTriangle size={16} />}
                  label={
                    rekon.seimbang
                      ? 'Ledger Seimbang (0 Selisih)'
                      : `Selisih Penampung ${formatRupiah(rekon.selisih_penampung ?? 0)}`
                  }
                  color={rekon.seimbang ? 'success' : 'error'}
                />
              )}
            </div>
            {rekonQuery.isLoading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
                <CircularProgress />
              </Box>
            ) : rekonQuery.isError ? (
              <Alert
                severity="error"
                action={
                  <Button color="inherit" size="small" onClick={() => rekonQuery.refetch()}>
                    Coba lagi
                  </Button>
                }
              >
                {pesanGalatKantin(rekonQuery.error, 'Gagal memuat laporan rekonsiliasi sekolah.')}
              </Alert>
            ) : (
              <Stack spacing={2.5}>
                <div className="ktn-kpi">
                  <KartuAngka
                    label="Dana penampung sekolah"
                    angka={formatRupiah(rekon?.dana_penampung_tercatat ?? 0)}
                    keterangan={`Seharusnya: ${formatRupiah(rekon?.dana_penampung_seharusnya ?? 0)}`}
                  />
                  <KartuAngka
                    label="Total saldo dompet murid"
                    angka={formatRupiah(rekon?.dompet_saldo_tercatat ?? 0)}
                    keterangan={`Total Top-Up: ${formatRupiah(rekon?.total_topup ?? 0)}`}
                  />
                  <KartuAngka
                    label="Saldo mengendap kantin"
                    angka={formatRupiah(rekon?.kantin_saldo_mengendap_tercatat ?? 0)}
                    keterangan={`Belanja Netto: ${formatRupiah((rekon?.total_belanja ?? 0) - (rekon?.total_reversal ?? 0))}`}
                  />
                  <KartuAngka
                    label="Total pencairan aktif"
                    angka={formatRupiah(rekon?.total_pencairan_aktif ?? 0)}
                    keterangan={
                      (rekon?.total_pencairan_diproses_pg ?? 0) > 0
                        ? `Menunggu: ${formatRupiah(rekon?.total_pencairan_menunggu ?? 0)} · Diproses PG: ${formatRupiah(rekon.total_pencairan_diproses_pg)}`
                        : `Menunggu: ${formatRupiah(rekon?.total_pencairan_menunggu ?? 0)}`
                    }
                  />
                  <KartuAngka
                    label="Koreksi isi saldo"
                    angka={formatRupiah(rekon?.total_koreksi_topup ?? 0)}
                    keterangan="Refund / chargeback isi saldo PG"
                  />
                  <KartuAngka
                    label="Pengembalian saldo murid"
                    angka={formatRupiah(rekon?.total_refund ?? 0)}
                    keterangan="Pengajuan saldo murid lulus / pindah"
                  />
                  <KartuAngka
                    label="Pemulihan pengembalian"
                    angka={formatRupiah(rekon?.total_pemulihan_refund ?? 0)}
                    keterangan="Saldo pulih dari pengembalian ditolak / gagal"
                  />
                  {((rekon?.kegiatan_saldo_tercatat ?? 0) > 0 || (rekon?.total_bayar_kegiatan ?? 0) > 0) && (
                    <KartuAngka
                      label="Dana kegiatan sekolah"
                      angka={formatRupiah(rekon?.kegiatan_saldo_tercatat ?? 0)}
                      keterangan={`Masuk: ${formatRupiah(rekon?.total_bayar_kegiatan ?? 0)} · Dicairkan: ${formatRupiah(rekon?.total_pencairan_kegiatan_aktif ?? 0)}`}
                    />
                  )}
                </div>

                {rekon?.ada_dana_dalam_proses_pg && (
                  <Alert severity="info">
                    Sedang ada transfer dalam proses di Payment Gateway: pencairan kantin {formatRupiah(rekon?.total_pencairan_diproses_pg ?? 0)} ({rekon?.jumlah_pencairan_diproses_pg ?? 0} transaksi) dan pengembalian saldo murid {formatRupiah(rekon?.total_refund_diproses_pg ?? 0)} ({rekon?.jumlah_refund_diproses_pg ?? 0} transaksi). Status diperbarui otomatis oleh webhook dan rekonsiliasi berkala.
                  </Alert>
                )}

                {/* Rincian Saldo Mengendap per Unit Kantin */}
                {rincianKantin.length > 0 && (
                  <>
                  <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<IconDownload size={15} />}
                      onClick={() =>
                        unduhCsvKantin({
                          namaBerkas: 'rekap-omzet-unit-kantin.csv',
                          kolom: [
                            { label: 'Unit Kantin', ambil: (r) => r.nama_kantin },
                            { label: 'Belanja Netto', ambil: (r) => (r.total_belanja ?? 0) - (r.total_reversal ?? 0) },
                            { label: 'Total Dicairkan', ambil: (r) => r.total_pencairan_aktif ?? 0 },
                            { label: 'Saldo Mengendap', ambil: (r) => r.saldo_mengendap_tercatat ?? 0 },
                            { label: 'Selisih', ambil: (r) => r.selisih ?? 0 },
                          ],
                          baris: rincianKantin,
                        })
                      }
                    >
                      Unduh CSV Omzet Unit
                    </Button>
                  </Box>
                  <TableContainer>
                    <Table>
                      <TableHead>
                        <TableRow>
                          <TableCell>Unit Kantin</TableCell>
                          <TableCell align="right">Belanja Netto</TableCell>
                          <TableCell align="right">Dicairkan</TableCell>
                          <TableCell align="right">Mengendap Tercatat</TableCell>
                          <TableCell align="right">Selisih</TableCell>
                          <TableCell align="center">Aksi</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {rincianKantin.map((row) => (
                          <TableRow key={row.kantin_id} hover>
                            <TableCell>
                              <Typography variant="subtitle2" fontWeight={600}>
                                {row.nama_kantin}
                              </Typography>
                            </TableCell>
                            <TableCell align="right">
                              {formatRupiah((row.total_belanja ?? 0) - (row.total_reversal ?? 0))}
                            </TableCell>
                            <TableCell align="right">{formatRupiah(row.total_pencairan_aktif ?? 0)}</TableCell>
                            <TableCell align="right">
                              <Typography variant="subtitle2" fontWeight={700} color="primary.main">
                                {formatRupiah(row.saldo_mengendap_tercatat ?? 0)}
                              </Typography>
                            </TableCell>
                            <TableCell align="right">
                              <Chip
                                size="small"
                                label={formatRupiah(row.selisih ?? 0)}
                                color={Number(row.selisih ?? 0) === 0 ? 'success' : 'error'}
                                variant="outlined"
                              />
                            </TableCell>
                            <TableCell align="center">
                              <Button
                                size="small"
                                variant="outlined"
                                disabled={(row.saldo_mengendap_tercatat ?? 0) <= 0}
                                onClick={() => {
                                  setErrorDialog('');
                                  setDialogBuat({ buka: true, kantinId: row.kantin_id });
                                }}
                              >
                                Cairkan
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                  </>
                )}
              </Stack>
            )}
          </section>

          {/* Daftar Riwayat Pencairan */}
          <section className="ktn-kartu">
            <div className="ktn-kartu-judul">
              <div>
                <h2>Riwayat pencairan dana kantin</h2>
                <p>Pencairan manual oleh sekolah maupun penarikan mandiri pedagang melalui Payment Gateway.</p>
              </div>
              <Button
                size="small"
                variant="outlined"
                startIcon={<IconDownload size={15} />}
                disabled={items.length === 0}
                onClick={() =>
                  unduhCsvKantin({
                    namaBerkas: 'riwayat-pencairan-kantin.csv',
                    kolom: [
                      { label: 'Waktu', ambil: (r) => formatWaktu(r.dibuat_pada, timeZone) },
                      { label: 'Kode Pencairan', ambil: (r) => r.kode_pencairan },
                      { label: 'Unit Kantin', ambil: (r) => r.kantin?.nama_kantin || '-' },
                      { label: 'Metode', ambil: (r) => r.metode_pencairan },
                      { label: 'Nominal', ambil: (r) => r.nominal },
                      { label: 'Status', ambil: (r) => metaStatusPencairan(r.status).label },
                      { label: 'Referensi', ambil: (r) => r.referensi_eksternal || '' },
                      { label: 'Catatan', ambil: (r) => r.catatan || '' },
                    ],
                    baris: items,
                  })
                }
              >
                Unduh CSV Pencairan
              </Button>
            </div>
            <div className="ktn-bilah">
              <div className="ktn-bilah-kiri">
                <CustomSelect
                  size="small"
                  displayEmpty
                  value={kantinFilter}
                  onChange={(e) => {
                    setKantinFilter(e.target.value);
                    setPage(0);
                  }}
                  sx={{ minWidth: 190 }}
                >
                  <MenuItem value="">Semua Unit Kantin</MenuItem>
                  {unitList.map((u) => (
                    <MenuItem key={u.id} value={String(u.id)}>
                      {u.nama_kantin}
                    </MenuItem>
                  ))}
                </CustomSelect>

                <CustomSelect
                  size="small"
                  displayEmpty
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(0);
                  }}
                  sx={{ minWidth: 200 }}
                >
                  <MenuItem value="">Semua Status</MenuItem>
                  <MenuItem value="MENUNGGU">Menunggu</MenuItem>
                  <MenuItem value="MENUNGGU_SUPER_ADMIN">Menunggu Super Admin</MenuItem>
                  <MenuItem value="DIPROSES">Sedang Diproses Bank/PG</MenuItem>
                  <MenuItem value="SELESAI">Selesai</MenuItem>
                  <MenuItem value="DIBATALKAN">Dibatalkan</MenuItem>
                </CustomSelect>
              </div>
            </div>

            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Waktu</TableCell>
                    <TableCell>Kode Pencairan</TableCell>
                    <TableCell>Unit Kantin</TableCell>
                    <TableCell align="center">Metode</TableCell>
                    <TableCell align="right">Nominal</TableCell>
                    <TableCell align="right">Saldo Sesudah</TableCell>
                    <TableCell align="center">Status</TableCell>
                    <TableCell>Catatan / Ref</TableCell>
                    <TableCell align="center">Aksi</TableCell>
                  </TableRow>
                </TableHead>
                  <TableBody>
                    {pencairanQuery.isLoading ? (
                      <TableRow>
                        <TableCell colSpan={KOLOM_PENCAIRAN} align="center" sx={{ py: 5 }}>
                          <CircularProgress />
                        </TableCell>
                      </TableRow>
                    ) : pencairanQuery.isError ? (
                      <TableRow>
                        <TableCell colSpan={KOLOM_PENCAIRAN} sx={{ py: 3 }}>
                          <Alert
                            severity="error"
                            action={(
                              <Button color="inherit" size="small" onClick={() => pencairanQuery.refetch()}>
                                Coba lagi
                              </Button>
                            )}
                          >
                            {pesanGalatKantin(pencairanQuery.error, 'Gagal memuat riwayat pencairan.')}
                          </Alert>
                        </TableCell>
                      </TableRow>
                    ) : items.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={KOLOM_PENCAIRAN} align="center" sx={{ py: 4 }}>
                          <Typography color="text.secondary">Belum ada riwayat pencairan dana kantin.</Typography>
                        </TableCell>
                      </TableRow>
                    ) : (
                      items.map((item) => {
                        const st = metaStatusPencairan(item.status);
                        return (
                          <TableRow key={item.id} hover>
                            <TableCell>{formatWaktu(item.dibuat_pada, timeZone)}</TableCell>
                            <TableCell>
                              <Typography variant="body2" fontWeight={600}>
                                {item.kode_pencairan}
                              </Typography>
                            </TableCell>
                            <TableCell>{item.kantin?.nama_kantin || '-'}</TableCell>
                            <TableCell align="center">
                              <Chip size="small" label={item.metode_pencairan} variant="outlined" />
                            </TableCell>
                            <TableCell align="right">
                              <Typography variant="body2" fontWeight={700}>
                                {formatRupiah(item.nominal)}
                              </Typography>
                            </TableCell>
                            <TableCell align="right">{formatRupiah(item.saldo_sesudah)}</TableCell>
                            <TableCell align="center">
                              <Chip size="small" label={st.label} color={st.color} />
                            </TableCell>
                            <TableCell>
                              <Typography variant="body2">{item.referensi_eksternal || item.catatan || '-'}</Typography>
                              {item.referensi_eksternal && item.catatan && (
                                <Typography variant="caption" color="text.secondary">
                                  {item.catatan}
                                </Typography>
                              )}
                            </TableCell>
                            <TableCell align="center">
                              {item.status === 'MENUNGGU' && item.metode_pencairan !== 'DISBURSEMENT_PG' ? (
                                <Button
                                  size="small"
                                  variant="outlined"
                                  startIcon={<IconEdit size={16} />}
                                  onClick={() => {
                                    setErrorDialog('');
                                    setWarningDialog('');
                                    setTargetStatus(item);
                                  }}
                                >
                                  Proses
                                </Button>
                              ) : item.metode_pencairan === 'DISBURSEMENT_PG' && (item.status === 'DIPROSES' || item.status === 'MENUNGGU_SUPER_ADMIN') ? (
                                <Typography variant="caption" color="text.secondary">
                                  Dikelola PG
                                </Typography>
                              ) : (
                                <Typography variant="caption" color="text.secondary">
                                  Final
                                </Typography>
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
                        colSpan={KOLOM_PENCAIRAN}
                        count={total}
                        rowsPerPage={rowsPerPage}
                        page={page}
                        onPageChange={(_, newPage) => setPage(newPage)}
                        onRowsPerPageChange={(e) => {
                          setRowsPerPage(parseInt(e.target.value, 10));
                          setPage(0);
                        }}
                        ActionsComponent={TablePaginationActions}
                      />
                    </TableRow>
                  </TableFooter>
                </Table>
              </TableContainer>
          </section>

          {/* Persetujuan Rekening Bank Pedagang Kantin */}
          <section className="ktn-kartu">
            <div className="ktn-kartu-judul">
              <div>
                <h2>Persetujuan rekening bank pedagang</h2>
                <p>Setiap pendaftaran maupun pergantian rekening bank pedagang wajib disetujui Admin Sekolah sebelum bisa digunakan untuk penarikan mandiri.</p>
              </div>
            </div>
            <TableContainer>
              <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Unit Kantin</TableCell>
                      <TableCell>Bank & Nomor Rekening</TableCell>
                      <TableCell>Nama Pemilik</TableCell>
                      <TableCell align="center">Status</TableCell>
                      <TableCell align="center">Aksi</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {rekeningSekolahQuery.isLoading ? (
                      <TableRow><TableCell colSpan={5} align="center" sx={{ py: 3 }}><CircularProgress size={24} /></TableCell></TableRow>
                    ) : rekeningSekolahQuery.isError ? (
                      <TableRow>
                        <TableCell colSpan={5} sx={{ py: 3 }}>
                          <Alert
                            severity="error"
                            action={(
                              <Button color="inherit" size="small" onClick={() => rekeningSekolahQuery.refetch()}>
                                Coba lagi
                              </Button>
                            )}
                          >
                            {pesanGalatKantin(rekeningSekolahQuery.error, 'Gagal memuat daftar pengajuan rekening pedagang.')}
                          </Alert>
                        </TableCell>
                      </TableRow>
                    ) : rekeningItems.length === 0 ? (
                      <TableRow><TableCell colSpan={5} align="center" sx={{ py: 3 }}><Typography color="text.secondary">Belum ada pengajuan rekening pedagang.</Typography></TableCell></TableRow>
                    ) : (
                      rekeningItems.map((rek) => {
                        const st = metaStatusRekening(rek.status);
                        return (
                          <TableRow key={rek.id} hover>
                            <TableCell><Typography variant="subtitle2" fontWeight={600}>{rek.kantin?.nama_kantin || `Kantin #${rek.kantin_id}`}</Typography></TableCell>
                            <TableCell>{rek.nama_bank} · <b>{rek.nomor_rekening}</b></TableCell>
                            <TableCell>{rek.nama_pemilik}</TableCell>
                            <TableCell align="center"><Chip size="small" label={st.label} color={st.color} /></TableCell>
                            <TableCell align="center">
                              {rek.status === 'MENUNGGU_PERSETUJUAN' ? (
                                <Stack direction="row" spacing={1} justifyContent="center">
                                  <Button
                                    size="small"
                                    variant="contained"
                                    color="success"
                                    disabled={putuskanRekeningMutation.isPending}
                                    onClick={() => putuskanRekeningMutation.mutate({ id: rek.id, payload: { keputusan: 'SETUJUI' } })}
                                  >
                                    Setujui
                                  </Button>
                                  <Button
                                    size="small"
                                    variant="outlined"
                                    color="error"
                                    disabled={putuskanRekeningMutation.isPending}
                                    onClick={() => {
                                      setTolakRekeningTarget(rek);
                                      setAlasanTolakRek('');
                                      setDialogTolakError('');
                                      setDialogTolakTakPasti('');
                                    }}
                                  >
                                    Tolak
                                  </Button>
                                </Stack>
                              ) : (
                                <Typography variant="caption" color="text.secondary">{rek.alasan_tolak || 'Final'}</Typography>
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
                        rowsPerPageOptions={[10, 25, 50]}
                        colSpan={5}
                        count={totalRekening}
                        rowsPerPage={rowsPerPageRekening}
                        page={pageRekening}
                        onPageChange={(_, p) => setPageRekening(p)}
                        onRowsPerPageChange={(e) => {
                          setRowsPerPageRekening(parseInt(e.target.value, 10));
                          setPageRekening(0);
                        }}
                        ActionsComponent={TablePaginationActions}
                      />
                    </TableRow>
                  </TableFooter>
                </Table>
              </TableContainer>
          </section>

          {/* Pemantauan Pengembalian Saldo Murid Lulus / Pindah */}
          <section className="ktn-kartu">
            <div className="ktn-kartu-judul">
              <div>
                <h2>Pengembalian saldo murid lulus / pindah</h2>
                <p>Daftar pengajuan pengembalian sisa saldo murid oleh Wali Utama (notifikasi otomatis masuk saat wali mengajukan).</p>
              </div>
            </div>
            <TableContainer>
              <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Waktu / Kode</TableCell>
                      <TableCell>Murid</TableCell>
                      <TableCell>Rekening Tujuan</TableCell>
                      <TableCell align="right">Nominal</TableCell>
                      <TableCell align="center">Kecocokan Nama</TableCell>
                      <TableCell align="center">Status</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {refundSekolahQuery.isLoading ? (
                      <TableRow><TableCell colSpan={6} align="center" sx={{ py: 3 }}><CircularProgress size={24} /></TableCell></TableRow>
                    ) : refundSekolahQuery.isError ? (
                      <TableRow>
                        <TableCell colSpan={6} sx={{ py: 3 }}>
                          <Alert
                            severity="error"
                            action={(
                              <Button color="inherit" size="small" onClick={() => refundSekolahQuery.refetch()}>
                                Coba lagi
                              </Button>
                            )}
                          >
                            {pesanGalatKantin(refundSekolahQuery.error, 'Gagal memuat daftar pengembalian saldo murid.')}
                          </Alert>
                        </TableCell>
                      </TableRow>
                    ) : refundItems.length === 0 ? (
                      <TableRow><TableCell colSpan={6} align="center" sx={{ py: 3 }}><Typography color="text.secondary">Belum ada pengajuan pengembalian saldo murid.</Typography></TableCell></TableRow>
                    ) : (
                      refundItems.map((rfd) => {
                        const st = metaStatusPengembalian(rfd.status);
                        return (
                          <TableRow key={rfd.id} hover>
                            <TableCell>
                              <Typography variant="body2" fontWeight={600}>{rfd.kode_pengembalian}</Typography>
                              <Typography variant="caption" color="text.secondary">{formatWaktu(rfd.dibuat_pada, timeZone)}</Typography>
                            </TableCell>
                            <TableCell>
                              <Typography variant="body2">{rfd.siswa?.nama || '-'}</Typography>
                              <Typography variant="caption" color="text.secondary">NISN {rfd.siswa?.nis || '-'} · {labelStatusMurid(rfd.siswa?.status)}</Typography>
                            </TableCell>
                            <TableCell>
                              <Typography variant="body2">{rfd.nama_bank} · {rfd.nomor_rekening}</Typography>
                              <Typography variant="caption" color="text.secondary">a.n. {rfd.nama_pemilik_rekening}</Typography>
                            </TableCell>
                            <TableCell align="right">
                              <Typography variant="body2" fontWeight={700}>{formatRupiah(rfd.nominal)}</Typography>
                            </TableCell>
                            <TableCell align="center">
                              <Chip
                                size="small"
                                label={rfd.nama_cocok ? 'Nama Cocok (Verif. Super Admin)' : 'Beda Nama (Verif. Super Admin)'}
                                color={rfd.nama_cocok ? 'info' : 'warning'}
                                variant="outlined"
                              />
                            </TableCell>
                            <TableCell align="center"><Chip size="small" label={st.label} color={st.color} /></TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                  <TableFooter>
                    <TableRow>
                      <TablePagination
                        rowsPerPageOptions={[10, 25, 50]}
                        colSpan={6}
                        count={totalRefund}
                        rowsPerPage={rowsPerPageRefund}
                        page={pageRefund}
                        onPageChange={(_, p) => setPageRefund(p)}
                        onRowsPerPageChange={(e) => {
                          setRowsPerPageRefund(parseInt(e.target.value, 10));
                          setPageRefund(0);
                        }}
                        ActionsComponent={TablePaginationActions}
                      />
                    </TableRow>
                  </TableFooter>
                </Table>
              </TableContainer>
          </section>
        </div>
      </Bingkai>

      <Dialog
        open={Boolean(tolakRekeningTarget)}
        onClose={() => {
          if (!putuskanRekeningMutation.isPending) {
            setTolakRekeningTarget(null);
            setDialogTolakError('');
            setDialogTolakTakPasti('');
          }
        }}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Tolak Pengajuan Rekening</DialogTitle>
        <DialogContent>
          {dialogTolakTakPasti && <Alert severity="warning" sx={{ mt: 1, mb: 1.5 }}>{dialogTolakTakPasti}</Alert>}
          {dialogTolakError && <Alert severity="error" sx={{ mt: 1, mb: 1.5 }}>{dialogTolakError}</Alert>}
          <TextField
            label="Alasan Penolakan"
            value={alasanTolakRek}
            onChange={(e) => setAlasanTolakRek(e.target.value)}
            multiline
            minRows={3}
            fullWidth
            sx={{ mt: 1 }}
            placeholder="Minimal 5 karakter"
          />
        </DialogContent>
        <DialogActions>
          <Button
            disabled={putuskanRekeningMutation.isPending}
            onClick={() => {
              setTolakRekeningTarget(null);
              setDialogTolakError('');
              setDialogTolakTakPasti('');
            }}
          >
            Batal
          </Button>
          <Button
            variant="contained"
            color="error"
            disabled={alasanTolakRek.trim().length < 5 || putuskanRekeningMutation.isPending}
            onClick={() => {
              setDialogTolakError('');
              setDialogTolakTakPasti('');
              putuskanRekeningMutation.mutate({
                id: tolakRekeningTarget.id,
                payload: { keputusan: 'TOLAK', alasan_tolak: alasanTolakRek.trim() },
              });
            }}
          >
            Tolak Rekening
          </Button>
        </DialogActions>
      </Dialog>

      <BuatPencairanDialog
        buka={dialogBuat.buka}
        unitList={unitList}
        kantinAwalId={dialogBuat.kantinId}
        sibuk={buatMutation.isPending}
        errorServer={errorDialog}
        onKirim={buatMutation.ajukan}
        onTutup={() => setDialogBuat({ buka: false, kantinId: null })}
      />

      <UbahStatusPencairanDialog
        buka={Boolean(targetStatus)}
        pencairan={targetStatus}
        sibuk={ubahStatusMutation.isPending}
        errorServer={errorDialog}
        warningServer={warningDialog}
        onKirim={(payload) => {
          setErrorDialog('');
          setWarningDialog('');
          ubahStatusMutation.mutate({ id: targetStatus.id, payload });
        }}
        onTutup={() => {
          setTargetStatus(null);
          setErrorDialog('');
          setWarningDialog('');
        }}
      />

      <DialogSudahBerhasil mutasi={buatMutation} />
    </PageContainer>
  );
};

KeuanganSekolahPage.propTypes = {
  isiSaldoDaring: PropTypes.bool,
};

export default KeuanganSekolahPage;
