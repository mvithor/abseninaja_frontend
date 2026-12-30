import { useState } from 'react';
import PropTypes from 'prop-types';
import { useOutletContext } from 'react-router-dom';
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
  MenuItem,
  Paper,
  Stack,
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
import Grid from '@mui/material/Grid';
import { IconAlertTriangle, IconBuildingBank, IconCashBanknote, IconCheck } from '@tabler/icons-react';
import Alerts from 'src/components/alerts/Alerts';
import PageContainer from 'src/components/container/PageContainer';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import TablePaginationActions from 'src/components/table-pagination-actions/TablePaginationActions';
import Bingkai from 'src/components/ui/Bingkai';
import KepalaHalaman from 'src/components/ui/KepalaHalaman';
import KartuAngka from 'src/components/ui/KartuAngka';
import 'src/apps/admin-kantin/kantinDesain.css';
import usePesanUang from 'src/apps/admin-kantin/usePesanUang';
import PeringatanTercatat from 'src/apps/admin-kantin/PeringatanTercatat';
import useKirimSekali from 'src/apps/admin-kantin/useKirimSekali';
import DialogSudahBerhasil from 'src/apps/admin-kantin/DialogSudahBerhasil';
import useMutasiUang from 'src/apps/admin-kantin/useMutasiUang';
import {
  PESAN_SUDAH_TERCATAT,
  penandaPencairanMandiri,
  percobaanBelumPasti,
  sasaranPencairanMandiri,
} from 'src/apps/admin-kantin/kunciKirim';
import { ISI_SALDO_DARING_DIRILIS } from 'src/apps/admin-kantin/isiSaldoDaring';
import {
  OPSI_MUTASI_TANPA_JEDA,
  klasifikasiHasilTidakPasti,
  useKunciHasilTidakPasti,
} from 'src/utils/hasilTidakPasti';
import { jagaMutasiSesi } from 'src/utils/cacheSesi';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import {
  ajukanPencairanMandiri,
  ajukanRekeningKantin,
  ambilDaftarPencairan,
  ambilRekeningKantin,
  ambilRekonsiliasiKantin,
  ambilRingkasanPencairan,
} from 'src/apps/admin-kantin/api';
import {
  KUNCI_KANTIN,
  buatKunciIdempotensi,
  formatRupiah,
  formatWaktu,
  metaStatusPencairan,
  pesanGalatKantin,
  pesanPenyediaPg,
} from 'src/apps/admin-kantin/kantin';

const KOLOM = 7;

/** `isiSaldoDaring` hanya diisi uji; halaman selalu mengikuti sakelarnya. */
const PencairanKantinPage = ({ isiSaldoDaring = ISI_SALDO_DARING_DIRILIS }) => {
  const userId = useSelector((state) => state.user.userId);
  const { profil, unitAktif = true } = useOutletContext() || {};
  const kantinId = profil?.kantin?.id;
  const timeZone = useSchoolTimezone();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [statusFilter, setStatusFilter] = useState('');
  const {
    success: successMsg, setSuccess: setSuccessMsg, error: errorMsg, setError: setErrorMsg, tercatat, setTercatat, kunci: kunciPesan,
  } = usePesanUang();
  const [pesanTakPasti, setPesanTakPasti] = useState('');

  // Dialog rekening bank
  const [bukaRekening, setBukaRekening] = useState(false);
  const [kodeBank, setKodeBank] = useState('BCA');
  const [nomorRekening, setNomorRekening] = useState('');
  const [namaPemilik, setNamaPemilik] = useState('');
  const [galatRekening, setGalatRekening] = useState('');
  const [infoTakPastiRekening, setInfoTakPastiRekening] = useState('');

  // Dialog tarik dana mandiri
  const [bukaTarik, setBukaTarik] = useState(false);
  const [nominalTarik, setNominalTarik] = useState('');
  const [catatanTarik, setCatatanTarik] = useState('');
  const [galatTarik, setGalatTarik] = useState('');
  const [peringatanTarikDitutup, setPeringatanTarikDitutup] = useState(false);

  const paramsQuery = {
    page: page + 1,
    limit: rowsPerPage,
    ...(statusFilter ? { status: statusFilter } : {}),
  };

  const rekonQuery = useQuery({
    queryKey: [KUNCI_KANTIN.rekonsiliasi, userId, 'pencairan-halaman'],
    queryFn: ambilRekonsiliasiKantin,
  });

  const rekeningQuery = useQuery({
    queryKey: [KUNCI_KANTIN.rekening, userId],
    queryFn: ambilRekeningKantin,
  });

  const ringkasanQuery = useQuery({
    queryKey: [KUNCI_KANTIN.ringkasanPencairan, userId],
    queryFn: ambilRingkasanPencairan,
  });

  const pencairanQuery = useQuery({
    queryKey: [KUNCI_KANTIN.pencairan, userId, paramsQuery],
    queryFn: () => ambilDaftarPencairan(paramsQuery),
    placeholderData: keepPreviousData,
  });

  const segarkanSemua = () => {
    queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN.profil, userId] });
    queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN.rekening, userId] });
    queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN.ringkasanPencairan, userId] });
    queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN.pencairan, userId] });
    queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN.rekonsiliasi, userId] });
  };

  const rekeningMutation = useKirimSekali(jagaMutasiSesi({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationFn: ajukanRekeningKantin,
    onSuccess: (res) => {
      segarkanSemua();
      setBukaRekening(false);
      setNomorRekening('');
      setNamaPemilik('');
      setGalatRekening('');
      setInfoTakPastiRekening('');
      setPesanTakPasti('');
      setErrorMsg('');
      setSuccessMsg(res?.msg || 'Pengajuan rekening bank dikirim ke Admin Sekolah.');
    },
    onError: (err) => {
      segarkanSemua();
      if (klasifikasiHasilTidakPasti(err).hasilTidakPasti) {
        const teks = 'Belum dapat dipastikan apakah pengajuan rekening sudah tersimpan karena jawaban server tidak diterima. Periksa status rekening sebelum mengajukan ulang.';
        setGalatRekening('');
        setInfoTakPastiRekening(teks);
        setPesanTakPasti(teks);
        return;
      }
      setInfoTakPastiRekening('');
      setGalatRekening(pesanGalatKantin(err, 'Pengajuan rekening bank belum dapat diproses.'));
    },
  }));

  const tarikMutation = useMutasiUang({
    jenis: 'pencairanMandiri',
    kirim: ajukanPencairanMandiri,
    sasaranDari: ({ nominal }) => sasaranPencairanMandiri(kantinId, nominal),
    penandaDari: ({ nominal }) => ({ kunci: penandaPencairanMandiri(kantinId), nilai: nominal }),
    onDikirim: () => setTercatat(''),
    onBerhasil: (res, { sudahTercatat }) => {
      segarkanSemua();
      setBukaTarik(false);
      setNominalTarik('');
      setCatatanTarik('');
      setGalatTarik('');
      setPesanTakPasti('');
      setErrorMsg('');
      if (sudahTercatat) setTercatat(PESAN_SUDAH_TERCATAT.pencairanMandiri);
      else setSuccessMsg(res?.msg || 'Penarikan dana kantin berhasil diproses.');
    },
    onTidakBerjalan: (pesan) => {
      segarkanSemua();
      setGalatTarik(pesan);
    },
    onGagal: (err, { belumPasti }) => {
      segarkanSemua();
      if (belumPasti) {
        // Peringatannya tampil lewat penanda dan kunci nominal ini; pesan penyedia menjelaskan apakah saldo sudah ditahan.
        setGalatTarik(pesanPenyediaPg(err) || '');
        setPeringatanTarikDitutup(false);
        return;
      }
      setGalatTarik(pesanGalatKantin(err, 'Penarikan dana belum dapat diproses.'));
    },
  });

  const rekon = rekonQuery.data;
  const rincian = rekon?.rincian_kantin?.[0] || null;
  const rekData = rekeningQuery.data;
  const ringkas = ringkasanQuery.data;
  const items = pencairanQuery.data?.items || [];
  const total = pencairanQuery.data?.pagination?.total ?? items.length;

  const nominalAngka = Number(String(nominalTarik || '').replace(/[^\d]/g, '')) || 0;
  const biayaTransfer = ringkas?.biaya_transfer ?? 2500;
  const danaDiterima = Math.max(0, nominalAngka - biayaTransfer);
  const melewatiBatasHarian =
    ringkas && nominalAngka > 0 && (ringkas.total_tarik_hari_ini || 0) + nominalAngka > (ringkas.batas_harian_otomatis || 5000000);

  const kunciTarik = useKunciHasilTidakPasti(
    bukaTarik && nominalAngka > 0 ? sasaranPencairanMandiri(kantinId, nominalAngka) : null,
  );
  // Bertahan sesudah pindah halaman, jadi penarikan yang belum pasti tetap dapat dikirim ulang walau saldo siap cair 0.
  const { entri: penandaTarik } = useKunciHasilTidakPasti(penandaPencairanMandiri(kantinId));
  const nominalTarikBelumPasti = percobaanBelumPasti(penandaTarik).at(-1)?.nilai ?? null;

  // Syarat ini hanya untuk penarikan BARU: server menjawab kunci lama sebelum memeriksa tunai, rekening, atau saldo.
  const bolehTarikBaru = Boolean(
    ringkasanQuery.isSuccess && ringkas?.topup_tunai_ditutup === true && ringkas?.punya_rekening_disetujui
  );
  const bisaTarikMandiri = Boolean(
    unitAktif &&
    (nominalTarikBelumPasti !== null ||
      (bolehTarikBaru && (ringkas?.saldo_siap_cair ?? 0) >= (ringkas?.minimal_tarik ?? 50000)))
  );

  const kirimRekening = (e) => {
    e.preventDefault();
    setGalatRekening('');
    setInfoTakPastiRekening('');
    const nomorBersih = nomorRekening.replace(/[\s-]+/g, '').trim();
    if (!/^\d{6,25}$/.test(nomorBersih)) {
      setGalatRekening('Nomor rekening harus berisi 6 sampai 25 digit angka.');
      return;
    }
    if (namaPemilik.trim().length < 3) {
      setGalatRekening('Nama pemilik rekening minimal 3 karakter.');
      return;
    }
    rekeningMutation.mutate({
      kode_bank: kodeBank,
      nomor_rekening: nomorBersih,
      nama_pemilik: namaPemilik.trim(),
    });
  };

  const kirimTarik = (e) => {
    e.preventDefault();
    setGalatTarik('');
    const minTarik = ringkas?.minimal_tarik ?? 50000;
    if (nominalAngka < minTarik) {
      setGalatTarik(`Minimal penarikan dana kantin adalah ${formatRupiah(minTarik)}.`);
      return;
    }
    if (!kunciTarik.terkunci && !bolehTarikBaru) {
      setGalatTarik('Penarikan baru belum dapat diajukan untuk sekolah ini. Hanya penarikan yang belum pasti, dengan nominal yang sama, yang dapat dikirim ulang.');
      return;
    }
    // Percobaan sebelumnya yang belum pasti mungkin sudah mengurangi saldo siap cair; loloskan agar server memutus dengan kunci idempoten yang sama.
    if (!kunciTarik.terkunci && ringkas && nominalAngka > ringkas.saldo_siap_cair) {
      setGalatTarik(`Nominal melebihi saldo siap cair (>24 jam) sebesar ${formatRupiah(ringkas.saldo_siap_cair)}.`);
      return;
    }
    tarikMutation.ajukan({
      nominal: nominalAngka,
      // Selalu kunci baru; `useMutasiUang` menggantinya dengan kunci lama selama nominal yang sama belum pasti.
      idempotency_key: buatKunciIdempotensi('pcr'),
      ...(catatanTarik.trim() ? { catatan: catatanTarik.trim() } : {}),
    });
  };

  return (
    <PageContainer title="Pencairan & Rekonsiliasi Kantin" description="Tarik dana mandiri, rekening bank, dan rekonsiliasi saldo kantin">
      <Bingkai kelas="ktn">
        <div className="ktn-badan">
          <KepalaHalaman
            judul="Pencairan & Rekonsiliasi"
            sub={['Kelola rekening bank tujuan, tarik dana mandiri via Payment Gateway, dan pantau rekonsiliasi saldo kantin.']}
          >
            <Button
              variant="contained"
              startIcon={<IconCashBanknote size={18} />}
              disabled={!bisaTarikMandiri}
              onClick={() => {
                setGalatTarik('');
                setNominalTarik(String(nominalTarikBelumPasti ?? (ringkas?.saldo_siap_cair || 50000)));
                setBukaTarik(true);
              }}
            >
              Tarik Dana ke Rekening
            </Button>
          </KepalaHalaman>

          <Alerts key={kunciPesan} error={errorMsg} success={successMsg} />
          <PeringatanTercatat pesan={tercatat} onTutup={() => setTercatat('')} />
          {pesanTakPasti && (
            <Alert severity="warning" onClose={() => setPesanTakPasti('')}>
              {pesanTakPasti}
            </Alert>
          )}
          {penandaTarik?.pesan && !peringatanTarikDitutup && (
            <Alert severity="warning" onClose={() => setPeringatanTarikDitutup(true)}>
              {penandaTarik.pesan}
            </Alert>
          )}
          {!unitAktif && (
            <Alert severity="warning">
              Unit kantin sedang nonaktif. Pengajuan rekening bank dan penarikan dana mandiri dikunci sementara.
            </Alert>
          )}

          {/* Rekening Bank & Tarik Dana Mandiri (PG Outbound) */}
          <Grid container spacing={2.5}>
            <Grid size={{ xs: 12, md: 5 }}>
              <section className="ktn-kartu" style={{ height: '100%' }}>
                <div className="ktn-kartu-judul">
                  <div>
                    <h2>Rekening bank kantin</h2>
                    <p>Rekening penerima pencairan yang telah disetujui Admin Sekolah.</p>
                  </div>
                </div>
                {rekeningQuery.isLoading ? (
                  <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}><CircularProgress size={28} /></Box>
                ) : rekeningQuery.isError ? (
                  <Alert
                    severity="error"
                    action={(
                      <Button color="inherit" size="small" onClick={() => rekeningQuery.refetch()}>
                        Coba lagi
                      </Button>
                    )}
                  >
                    {pesanGalatKantin(rekeningQuery.error, 'Gagal memuat data rekening bank kantin.')}
                  </Alert>
                ) : (
                  <Stack spacing={2}>
                    {rekData?.rekening_aktif ? (
                      <Paper variant="outlined" sx={{ p: 2 }}>
                        <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
                          <Typography variant="subtitle2" fontWeight={700}>{rekData.rekening_aktif.nama_bank}</Typography>
                          <Chip size="small" label="Disetujui" color="success" />
                        </Stack>
                        <Typography variant="h5" fontWeight={700} sx={{ letterSpacing: 0.5 }}>
                          {rekData.rekening_aktif.nomor_rekening}
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                          a.n. {rekData.rekening_aktif.nama_pemilik}
                        </Typography>
                      </Paper>
                    ) : (
                      <Alert severity="warning">
                        Belum ada rekening bank yang disetujui Admin Sekolah. Daftarkan rekening terlebih dahulu untuk menarik dana.
                      </Alert>
                    )}

                    {rekData?.pengajuan_menunggu && (
                      <Alert severity="info">
                        Pengajuan rekening {rekData.pengajuan_menunggu.nama_bank} ({rekData.pengajuan_menunggu.nomor_rekening}) sedang menunggu persetujuan Admin Sekolah.
                      </Alert>
                    )}

                    {rekData?.riwayat?.[0]?.status === 'DITOLAK' && !rekData?.pengajuan_menunggu && (
                      <Alert severity="error">
                        Pengajuan rekening terakhir ditolak: {rekData.riwayat[0].alasan_tolak || '-'}
                      </Alert>
                    )}

                    <Button
                      variant="outlined"
                      startIcon={<IconBuildingBank size={18} />}
                      disabled={!unitAktif || Boolean(rekData?.pengajuan_menunggu)}
                      onClick={() => {
                        setGalatRekening('');
                        setInfoTakPastiRekening('');
                        setBukaRekening(true);
                      }}
                    >
                      {rekData?.rekening_aktif ? 'Ajukan Ganti Rekening' : 'Daftarkan Rekening Bank'}
                    </Button>
                  </Stack>
                )}
              </section>
            </Grid>

            <Grid size={{ xs: 12, md: 7 }}>
              <section className="ktn-kartu" style={{ height: '100%' }}>
                <div className="ktn-kartu-judul">
                  <div>
                    <h2>Tarik dana mandiri (Payment Gateway)</h2>
                    <p>Penjualan yang sudah melewati 24 jam dapat ditarik langsung ke rekening disetujui.</p>
                  </div>
                </div>
                {ringkasanQuery.isLoading ? (
                  <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}><CircularProgress size={28} /></Box>
                ) : ringkasanQuery.isError ? (
                  <Alert
                    severity="error"
                    action={(
                      <Button color="inherit" size="small" onClick={() => ringkasanQuery.refetch()}>
                        Coba lagi
                      </Button>
                    )}
                  >
                    {pesanGalatKantin(ringkasanQuery.error, 'Gagal memuat ringkasan saldo siap cair.')}
                  </Alert>
                ) : (
                  <Stack spacing={2}>
                    {ringkas && !ringkas.topup_tunai_ditutup && (
                      <Alert severity="warning">
                        {isiSaldoDaring
                          ? 'Tarik dana mandiri lewat Payment Gateway baru aktif setelah Admin Sekolah menutup isi saldo tunai untuk sekolah ini.'
                          : 'Tarik dana mandiri belum dibuka untuk sekolah ini. Pencairan dicatat oleh Admin Sekolah.'}
                      </Alert>
                    )}

                    <Grid container spacing={2}>
                      <Grid size={{ xs: 12, sm: 4 }}>
                        <Paper variant="outlined" sx={{ p: 1.75, height: '100%' }}>
                          <Typography variant="caption" color="text.secondary">Saldo Siap Cair (&gt;24 jam)</Typography>
                          <Typography variant="h4" fontWeight={700} color="success.main" sx={{ mt: 0.5 }}>
                            {formatRupiah(ringkas?.saldo_siap_cair ?? 0)}
                          </Typography>
                        </Paper>
                      </Grid>
                      <Grid size={{ xs: 12, sm: 4 }}>
                        <Paper variant="outlined" sx={{ p: 1.75, height: '100%' }}>
                          <Typography variant="caption" color="text.secondary">Masa Tunggu (&lt;24 jam)</Typography>
                          <Typography variant="h4" fontWeight={700} sx={{ mt: 0.5 }}>
                            {formatRupiah(ringkas?.penjualan_belum_matang_24_jam ?? 0)}
                          </Typography>
                        </Paper>
                      </Grid>
                      <Grid size={{ xs: 12, sm: 4 }}>
                        <Paper variant="outlined" sx={{ p: 1.75, height: '100%' }}>
                          <Typography variant="caption" color="text.secondary">Kuota Otomatis Hari Ini</Typography>
                          <Typography variant="h4" fontWeight={700} sx={{ mt: 0.5 }}>
                            {formatRupiah(ringkas?.sisa_batas_harian_otomatis ?? 5000000)}
                          </Typography>
                        </Paper>
                      </Grid>
                    </Grid>

                    <Typography variant="caption" color="text.secondary">
                      Ketentuan: minimal {formatRupiah(ringkas?.minimal_tarik ?? 50000)}, biaya transfer {formatRupiah(biayaTransfer)} ditanggung pedagang, total penarikan &gt; {formatRupiah(ringkas?.batas_harian_otomatis ?? 5000000)}/hari menunggu persetujuan Super Admin.
                    </Typography>
                  </Stack>
                )}
              </section>
            </Grid>
          </Grid>

          {/* Panel Audit Rekonsiliasi Ledger Unit Kantin */}
          <section className="ktn-kartu">
            <div className="ktn-kartu-judul">
              <div>
                <h2>Rekonsiliasi ledger kantin</h2>
                <p>Rumus audit: Total Belanja − Total Reversal − Total Pencairan Aktif = Saldo Mengendap Seharusnya.</p>
              </div>
              {rekon && (
                <Chip
                  icon={rekon.seimbang ? <IconCheck size={16} /> : <IconAlertTriangle size={16} />}
                  label={rekon.seimbang ? 'Ledger Seimbang (0 Selisih)' : `Selisih ${formatRupiah(rekon.selisih_kantin ?? 0)}`}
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
                {pesanGalatKantin(rekonQuery.error, 'Gagal memuat laporan rekonsiliasi.')}
              </Alert>
            ) : (
              <div className="ktn-kpi">
                <KartuAngka
                  label="Saldo mengendap tercatat"
                  angka={formatRupiah(rincian?.saldo_mengendap_tercatat ?? rekon?.kantin_saldo_mengendap_tercatat ?? 0)}
                  keterangan="Hak penjualan tersimpan di buku besar"
                />
                <KartuAngka
                  label="Saldo mengendap seharusnya"
                  angka={formatRupiah(rincian?.saldo_mengendap_seharusnya ?? rekon?.kantin_saldo_mengendap_seharusnya ?? 0)}
                  keterangan="Hasil hitung rumus rekonsiliasi"
                />
                <KartuAngka
                  label="Belanja netto"
                  angka={formatRupiah((rekon?.total_belanja ?? 0) - (rekon?.total_reversal ?? 0))}
                  keterangan="Total belanja dikurangi reversal"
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
              </div>
            )}
          </section>

          {/* Tabel Riwayat Pencairan */}
          <section className="ktn-kartu">
            <div className="ktn-kartu-judul">
              <div>
                <h2>Riwayat pencairan dana kantin</h2>
                <p>Mencakup pencairan mandiri Payment Gateway maupun pencairan yang dicatat Bendahara / Admin Sekolah.</p>
              </div>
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

            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Waktu</TableCell>
                    <TableCell>Kode Pencairan</TableCell>
                    <TableCell align="center">Metode</TableCell>
                    <TableCell align="right">Nominal / Diterima</TableCell>
                    <TableCell align="right">Saldo Sesudah</TableCell>
                    <TableCell align="center">Status</TableCell>
                    <TableCell>Rekening / Ref</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {pencairanQuery.isLoading ? (
                    <TableRow>
                      <TableCell colSpan={KOLOM} align="center" sx={{ py: 5 }}><CircularProgress /></TableCell>
                    </TableRow>
                  ) : pencairanQuery.isError ? (
                    <TableRow>
                      <TableCell colSpan={KOLOM} sx={{ py: 3 }}>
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
                      <TableCell colSpan={KOLOM} align="center" sx={{ py: 4 }}>
                        <Typography color="text.secondary">Belum ada riwayat pencairan dana.</Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    items.map((p) => {
                      const st = metaStatusPencairan(p.status);
                      return (
                        <TableRow key={p.id} hover>
                          <TableCell>{formatWaktu(p.dibuat_pada, timeZone)}</TableCell>
                          <TableCell><Typography variant="body2" fontWeight={600}>{p.kode_pencairan}</Typography></TableCell>
                          <TableCell align="center"><Chip size="small" label={p.metode_pencairan} variant="outlined" /></TableCell>
                          <TableCell align="right">
                            <Typography variant="body2" fontWeight={700}>{formatRupiah(p.nominal)}</Typography>
                            {p.biaya_transfer > 0 && (
                              <Typography variant="caption" color="text.secondary" display="block">
                                Bersih {formatRupiah(p.nominal_diterima)} (biaya {formatRupiah(p.biaya_transfer)})
                              </Typography>
                            )}
                          </TableCell>
                          <TableCell align="right">{formatRupiah(p.saldo_sesudah)}</TableCell>
                          <TableCell align="center"><Chip size="small" label={st.label} color={st.color} /></TableCell>
                          <TableCell>
                            {p.bank_snapshot && (
                              <Typography variant="body2">{p.bank_snapshot} · {p.nomor_rekening_snapshot}</Typography>
                            )}
                            <Typography variant="caption" color="text.secondary" display="block">
                              {p.alasan_tolak || p.referensi_eksternal || p.catatan || '-'}
                            </Typography>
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
                      colSpan={KOLOM}
                      count={total}
                      rowsPerPage={rowsPerPage}
                      page={page}
                      SelectProps={{ inputProps: { 'aria-label': 'baris per halaman' } }}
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
        </div>
      </Bingkai>

      {/* Dialog Daftarkan / Ganti Rekening Bank */}
      <Dialog open={bukaRekening} onClose={() => !rekeningMutation.isPending && setBukaRekening(false)} maxWidth="sm" fullWidth>
        <form onSubmit={kirimRekening}>
          <DialogTitle>{rekData?.rekening_aktif ? 'Ajukan Ganti Rekening Kantin' : 'Daftarkan Rekening Bank Kantin'}</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              {infoTakPastiRekening && <Alert severity="warning">{infoTakPastiRekening}</Alert>}
              {galatRekening && <Alert severity="error">{galatRekening}</Alert>}
              <Alert severity="info">
                Rekening baru akan aktif setelah diperiksa dan disetujui oleh Admin Sekolah.
              </Alert>
              <Box>
                <CustomFormLabel htmlFor="bank-rekening-kantin" sx={{ mt: 0 }}>
                  Bank Tujuan
                </CustomFormLabel>
                <CustomSelect
                  id="bank-rekening-kantin"
                  size="small"
                  value={kodeBank}
                  onChange={(e) => setKodeBank(e.target.value)}
                  fullWidth
                >
                  {(rekData?.daftar_bank || [
                    { kode: 'BCA', nama: 'Bank Central Asia (BCA)' },
                    { kode: 'BNI', nama: 'Bank Negara Indonesia (BNI)' },
                    { kode: 'BRI', nama: 'Bank Rakyat Indonesia (BRI)' },
                    { kode: 'MANDIRI', nama: 'Bank Mandiri' },
                    { kode: 'BSI', nama: 'Bank Syariah Indonesia (BSI)' },
                    { kode: 'PERMATA', nama: 'Bank Permata' },
                  ]).map((b) => (
                    <MenuItem key={b.kode} value={b.kode}>{b.nama}</MenuItem>
                  ))}
                </CustomSelect>
              </Box>
              <TextField
                label="Nomor Rekening"
                value={nomorRekening}
                onChange={(e) => setNomorRekening(e.target.value)}
                placeholder="Contoh: 1234567890"
                helperText="Isi 6 sampai 25 digit angka."
                fullWidth
                required
              />
              <TextField
                label="Nama Pemilik Rekening"
                value={namaPemilik}
                onChange={(e) => setNamaPemilik(e.target.value)}
                placeholder="Sesuai buku tabungan"
                fullWidth
                required
              />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setBukaRekening(false)} disabled={rekeningMutation.isPending}>Batal</Button>
            <Button type="submit" variant="contained" disabled={rekeningMutation.isPending}>
              {rekeningMutation.isPending ? 'Mengirim...' : 'Kirim untuk Persetujuan'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Dialog Tarik Dana Mandiri */}
      <Dialog open={bukaTarik} onClose={() => !tarikMutation.isPending && setBukaTarik(false)} maxWidth="sm" fullWidth>
        <form onSubmit={kirimTarik}>
          <DialogTitle>Tarik Dana Mandiri ke Rekening</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              {kunciTarik.entri?.pesan && <Alert severity="warning">{kunciTarik.entri.pesan}</Alert>}
              {galatTarik && <Alert severity="error">{galatTarik}</Alert>}
              {kunciTarik.terkunci && (
                <Alert severity="info">
                  Kirim ulang ini mengikuti pengajuan semula. Bila pengajuan itu sudah tercatat, rekening tujuan dan biaya transfernya tetap yang lama, walau rekening aktif sudah berganti. Rinciannya ada di riwayat pencairan.
                </Alert>
              )}
              {!kunciTarik.terkunci && ringkas?.rekening_aktif && (
                <Paper variant="outlined" sx={{ p: 1.5 }}>
                  <Typography variant="caption" color="text.secondary">Rekening Tujuan Disetujui</Typography>
                  <Typography variant="subtitle2" fontWeight={700}>
                    {ringkas.rekening_aktif.nama_bank} · {ringkas.rekening_aktif.nomor_rekening} ({ringkas.rekening_aktif.nama_pemilik})
                  </Typography>
                </Paper>
              )}
              <TextField
                label="Nominal Penarikan (Rp)"
                value={nominalTarik}
                onChange={(e) => setNominalTarik(e.target.value.replace(/[^\d]/g, ''))}
                helperText={kunciTarik.terkunci
                  ? 'Biarkan nominal ini untuk melanjutkan pengajuan semula.'
                  : `Maksimal saldo siap cair (>24 jam): ${formatRupiah(ringkas?.saldo_siap_cair ?? 0)}`}
                fullWidth
                required
              />
              {!kunciTarik.terkunci && (
                <Paper variant="outlined" sx={{ p: 1.5, bgcolor: 'grey.50' }}>
                  <Stack spacing={0.5}>
                    <Stack direction="row" justifyContent="space-between">
                      <Typography variant="body2">Nominal ditarik</Typography>
                      <Typography variant="body2" fontWeight={600}>{formatRupiah(nominalAngka)}</Typography>
                    </Stack>
                    <Stack direction="row" justifyContent="space-between">
                      <Typography variant="body2">Biaya transfer (ditanggung pedagang)</Typography>
                      <Typography variant="body2" color="error.main">-{formatRupiah(biayaTransfer)}</Typography>
                    </Stack>
                    <Stack direction="row" justifyContent="space-between">
                      <Typography variant="subtitle2" fontWeight={700}>Dana diterima di rekening</Typography>
                      <Typography variant="subtitle2" fontWeight={700} color="success.main">{formatRupiah(danaDiterima)}</Typography>
                    </Stack>
                  </Stack>
                </Paper>
              )}
              {!kunciTarik.terkunci && melewatiBatasHarian && (
                <Alert severity="info">
                  Total penarikan hari ini melebihi {formatRupiah(ringkas.batas_harian_otomatis)}. Pengajuan ini akan diteruskan untuk persetujuan Super Admin.
                </Alert>
              )}
              <TextField
                label="Catatan (opsional)"
                value={catatanTarik}
                onChange={(e) => setCatatanTarik(e.target.value)}
                fullWidth
              />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setBukaTarik(false)} disabled={tarikMutation.isPending}>Batal</Button>
            <Button type="submit" variant="contained" disabled={tarikMutation.isPending || nominalAngka < (ringkas?.minimal_tarik ?? 50000)}>
              {tarikMutation.isPending ? 'Memproses...' : 'Konfirmasi Tarik Dana'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <DialogSudahBerhasil mutasi={tarikMutation} />
    </PageContainer>
  );
};

PencairanKantinPage.propTypes = {
  isiSaldoDaring: PropTypes.bool,
};

export default PencairanKantinPage;
