import { useState } from 'react';
import { useSelector } from 'react-redux';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import ParentCard from 'src/components/shared/ParentCard';
import TablePaginationActions from 'src/components/table-pagination-actions/TablePaginationActions';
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
  metaStatusRekening,
  pesanGalatKantin,
} from 'src/apps/admin-kantin/kantin';

const KOLOM = 7;

const PencairanKantinPage = () => {
  const userId = useSelector((state) => state.user.userId);
  const timeZone = useSchoolTimezone();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [statusFilter, setStatusFilter] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Dialog rekening bank
  const [bukaRekening, setBukaRekening] = useState(false);
  const [kodeBank, setKodeBank] = useState('BCA');
  const [nomorRekening, setNomorRekening] = useState('');
  const [namaPemilik, setNamaPemilik] = useState('');
  const [galatRekening, setGalatRekening] = useState('');

  // Dialog tarik dana mandiri
  const [bukaTarik, setBukaTarik] = useState(false);
  const [nominalTarik, setNominalTarik] = useState('');
  const [catatanTarik, setCatatanTarik] = useState('');
  const [kunciIdemTarik, setKunciIdemTarik] = useState(() => buatKunciIdempotensi('pcr'));
  const [galatTarik, setGalatTarik] = useState('');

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
    queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN.rekening, userId] });
    queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN.ringkasanPencairan, userId] });
    queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN.pencairan, userId] });
    queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN.rekonsiliasi, userId] });
  };

  const rekeningMutation = useMutation({
    mutationFn: ajukanRekeningKantin,
    onSuccess: (res) => {
      segarkanSemua();
      setBukaRekening(false);
      setNomorRekening('');
      setNamaPemilik('');
      setGalatRekening('');
      setErrorMsg('');
      setSuccessMsg(res?.msg || 'Pengajuan rekening bank dikirim ke Admin Sekolah.');
    },
    onError: (err) => setGalatRekening(pesanGalatKantin(err, 'Gagal mengajukan rekening bank.')),
  });

  const tarikMutation = useMutation({
    mutationFn: ajukanPencairanMandiri,
    onSuccess: (res) => {
      segarkanSemua();
      setBukaTarik(false);
      setNominalTarik('');
      setCatatanTarik('');
      setGalatTarik('');
      setKunciIdemTarik(buatKunciIdempotensi('pcr'));
      setErrorMsg('');
      setSuccessMsg(res?.msg || 'Penarikan dana kantin berhasil diproses.');
    },
    onError: (err) => setGalatTarik(pesanGalatKantin(err, 'Gagal memproses penarikan dana.')),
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

  const bisaTarikMandiri = Boolean(
    ringkas?.topup_tunai_ditutup &&
    ringkas?.punya_rekening_disetujui &&
    (ringkas?.saldo_siap_cair ?? 0) >= (ringkas?.minimal_tarik ?? 50000)
  );

  const kirimRekening = (e) => {
    e.preventDefault();
    setGalatRekening('');
    const nomorBersih = nomorRekening.replace(/[\s-]+/g, '').trim();
    if (!/^\d{6,30}$/.test(nomorBersih)) {
      setGalatRekening('Nomor rekening harus berisi 6 sampai 30 digit angka.');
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
    if (ringkas && nominalAngka > ringkas.saldo_siap_cair) {
      setGalatTarik(`Nominal melebihi saldo siap cair (>24 jam) sebesar ${formatRupiah(ringkas.saldo_siap_cair)}.`);
      return;
    }
    tarikMutation.mutate({
      nominal: nominalAngka,
      idempotency_key: kunciIdemTarik,
      ...(catatanTarik.trim() ? { catatan: catatanTarik.trim() } : {}),
    });
  };

  return (
    <PageContainer title="Pencairan & Rekonsiliasi Kantin" description="Tarik dana mandiri, rekening bank, dan rekonsiliasi saldo kantin">
      <Stack spacing={3}>
        <Alerts error={errorMsg} success={successMsg} />

        {/* Rekening Bank & Tarik Dana Mandiri (PG Outbound) */}
        <Grid container spacing={3}>
          <Grid size={{ xs: 12, md: 5 }}>
            <ParentCard title="Rekening Bank Kantin">
              {rekeningQuery.isLoading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}><CircularProgress size={28} /></Box>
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
                    disabled={Boolean(rekData?.pengajuan_menunggu)}
                    onClick={() => {
                      setGalatRekening('');
                      setBukaRekening(true);
                    }}
                  >
                    {rekData?.rekening_aktif ? 'Ajukan Ganti Rekening' : 'Daftarkan Rekening Bank'}
                  </Button>
                </Stack>
              )}
            </ParentCard>
          </Grid>

          <Grid size={{ xs: 12, md: 7 }}>
            <ParentCard title="Tarik Dana Mandiri (Payment Gateway)">
              {ringkasanQuery.isLoading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}><CircularProgress size={28} /></Box>
              ) : (
                <Stack spacing={2}>
                  {ringkas && !ringkas.topup_tunai_ditutup && (
                    <Alert severity="warning">
                      Tarik dana mandiri lewat Payment Gateway baru aktif setelah Admin Sekolah menutup isi saldo tunai untuk sekolah ini.
                    </Alert>
                  )}

                  <Grid container spacing={2}>
                    <Grid size={{ xs: 12, sm: 4 }}>
                      <Paper variant="outlined" sx={{ p: 1.5 }}>
                        <Typography variant="caption" color="text.secondary">Saldo Siap Cair (&gt;24 jam)</Typography>
                        <Typography variant="h4" fontWeight={700} color="success.main" sx={{ mt: 0.5 }}>
                          {formatRupiah(ringkas?.saldo_siap_cair ?? 0)}
                        </Typography>
                      </Paper>
                    </Grid>
                    <Grid size={{ xs: 12, sm: 4 }}>
                      <Paper variant="outlined" sx={{ p: 1.5 }}>
                        <Typography variant="caption" color="text.secondary">Masa Tunggu (&lt;24 jam)</Typography>
                        <Typography variant="h4" fontWeight={700} sx={{ mt: 0.5 }}>
                          {formatRupiah(ringkas?.penjualan_belum_matang_24_jam ?? 0)}
                        </Typography>
                      </Paper>
                    </Grid>
                    <Grid size={{ xs: 12, sm: 4 }}>
                      <Paper variant="outlined" sx={{ p: 1.5 }}>
                        <Typography variant="caption" color="text.secondary">Sisa Kuota Otomatis Hari Ini</Typography>
                        <Typography variant="h4" fontWeight={700} sx={{ mt: 0.5 }}>
                          {formatRupiah(ringkas?.sisa_batas_harian_otomatis ?? 5000000)}
                        </Typography>
                      </Paper>
                    </Grid>
                  </Grid>

                  <Typography variant="caption" color="text.secondary">
                    Ketentuan: minimal {formatRupiah(ringkas?.minimal_tarik ?? 50000)}, biaya transfer {formatRupiah(biayaTransfer)} ditanggung pedagang, total penarikan &gt; {formatRupiah(ringkas?.batas_harian_otomatis ?? 5000000)}/hari menunggu persetujuan Super Admin.
                  </Typography>

                  <Box>
                    <Button
                      variant="contained"
                      startIcon={<IconCashBanknote size={18} />}
                      disabled={!bisaTarikMandiri}
                      onClick={() => {
                        setGalatTarik('');
                        setKunciIdemTarik(buatKunciIdempotensi('pcr'));
                        setNominalTarik(String(ringkas?.saldo_siap_cair || 50000));
                        setBukaTarik(true);
                      }}
                    >
                      Tarik Dana ke Rekening
                    </Button>
                  </Box>
                </Stack>
              )}
            </ParentCard>
          </Grid>
        </Grid>

        {/* Panel Audit Rekonsiliasi Ledger Unit Kantin */}
        <ParentCard title="Rekonsiliasi Ledger Kantin">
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
            <Stack spacing={2}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
                <Typography variant="body2" color="text.secondary">
                  Rumus audit: Total Belanja − Total Reversal − Total Pencairan Aktif = Saldo Mengendap Seharusnya
                </Typography>
                <Chip
                  icon={rekon?.seimbang ? <IconCheck size={16} /> : <IconAlertTriangle size={16} />}
                  label={rekon?.seimbang ? 'Ledger Seimbang (0 Selisih)' : `Selisih ${formatRupiah(rekon?.selisih_kantin ?? 0)}`}
                  color={rekon?.seimbang ? 'success' : 'error'}
                />
              </Box>

              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                  <Paper variant="outlined" sx={{ p: 2 }}>
                    <Typography variant="caption" color="text.secondary">Saldo Mengendap Tercatat</Typography>
                    <Typography variant="h4" fontWeight={700} color="primary.main" sx={{ mt: 0.5 }}>
                      {formatRupiah(rincian?.saldo_mengendap_tercatat ?? rekon?.kantin_saldo_mengendap_tercatat ?? 0)}
                    </Typography>
                  </Paper>
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                  <Paper variant="outlined" sx={{ p: 2 }}>
                    <Typography variant="caption" color="text.secondary">Saldo Mengendap Seharusnya</Typography>
                    <Typography variant="h4" fontWeight={700} sx={{ mt: 0.5 }}>
                      {formatRupiah(rincian?.saldo_mengendap_seharusnya ?? rekon?.kantin_saldo_mengendap_seharusnya ?? 0)}
                    </Typography>
                  </Paper>
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                  <Paper variant="outlined" sx={{ p: 2 }}>
                    <Typography variant="caption" color="text.secondary">Belanja Netto (Belanja − Reversal)</Typography>
                    <Typography variant="h4" fontWeight={700} sx={{ mt: 0.5 }}>
                      {formatRupiah((rekon?.total_belanja ?? 0) - (rekon?.total_reversal ?? 0))}
                    </Typography>
                  </Paper>
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                  <Paper variant="outlined" sx={{ p: 2 }}>
                    <Typography variant="caption" color="text.secondary">Total Pencairan Aktif</Typography>
                    <Typography variant="h4" fontWeight={700} sx={{ mt: 0.5 }}>
                      {formatRupiah(rekon?.total_pencairan_aktif ?? 0)}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Menunggu: {formatRupiah(rekon?.total_pencairan_menunggu ?? 0)}
                      {(rekon?.total_pencairan_diproses_pg ?? 0) > 0
                        ? ` · Diproses PG: ${formatRupiah(rekon.total_pencairan_diproses_pg)}`
                        : ''}
                    </Typography>
                  </Paper>
                </Grid>
              </Grid>
            </Stack>
          )}
        </ParentCard>

        {/* Tabel Riwayat Pencairan */}
        <ParentCard title="Riwayat Pencairan Dana Kantin">
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, gap: 1.5, flexWrap: 'wrap' }}>
            <Typography variant="body2" color="text.secondary">
              Mencakup pencairan mandiri Payment Gateway maupun pencairan yang dicatat Bendahara / Admin Sekolah.
            </Typography>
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
          </Box>

          <Paper variant="outlined">
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell><Typography variant="h6" sx={{ fontSize: '1rem' }}>Waktu</Typography></TableCell>
                    <TableCell><Typography variant="h6" sx={{ fontSize: '1rem' }}>Kode Pencairan</Typography></TableCell>
                    <TableCell align="center"><Typography variant="h6" sx={{ fontSize: '1rem' }}>Metode</Typography></TableCell>
                    <TableCell align="right"><Typography variant="h6" sx={{ fontSize: '1rem' }}>Nominal / Diterima</Typography></TableCell>
                    <TableCell align="right"><Typography variant="h6" sx={{ fontSize: '1rem' }}>Saldo Sesudah</Typography></TableCell>
                    <TableCell align="center"><Typography variant="h6" sx={{ fontSize: '1rem' }}>Status</Typography></TableCell>
                    <TableCell><Typography variant="h6" sx={{ fontSize: '1rem' }}>Rekening / Ref</Typography></TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {pencairanQuery.isLoading ? (
                    <TableRow>
                      <TableCell colSpan={KOLOM} align="center" sx={{ py: 5 }}><CircularProgress /></TableCell>
                    </TableRow>
                  ) : pencairanQuery.isError ? (
                    <TableRow>
                      <TableCell colSpan={KOLOM} align="center" sx={{ py: 4 }}>
                        <Typography color="error">{pesanGalatKantin(pencairanQuery.error, 'Gagal memuat riwayat pencairan.')}</Typography>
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
          </Paper>
        </ParentCard>
      </Stack>

      {/* Dialog Daftarkan / Ganti Rekening Bank */}
      <Dialog open={bukaRekening} onClose={() => !rekeningMutation.isPending && setBukaRekening(false)} maxWidth="sm" fullWidth>
        <form onSubmit={kirimRekening}>
          <DialogTitle>{rekData?.rekening_aktif ? 'Ajukan Ganti Rekening Kantin' : 'Daftarkan Rekening Bank Kantin'}</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              {galatRekening && <Alert severity="error">{galatRekening}</Alert>}
              <Alert severity="info">
                Rekening baru akan aktif setelah diperiksa dan disetujui oleh Admin Sekolah.
              </Alert>
              <TextField
                select
                label="Bank Tujuan"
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
              </TextField>
              <TextField
                label="Nomor Rekening"
                value={nomorRekening}
                onChange={(e) => setNomorRekening(e.target.value)}
                placeholder="Contoh: 1234567890"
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
              {galatTarik && <Alert severity="error">{galatTarik}</Alert>}
              {ringkas?.rekening_aktif && (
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
                onChange={(e) => {
                  setNominalTarik(e.target.value.replace(/[^\d]/g, ''));
                  setKunciIdemTarik(buatKunciIdempotensi('pcr'));
                }}
                helperText={`Maksimal saldo siap cair (>24 jam): ${formatRupiah(ringkas?.saldo_siap_cair ?? 0)}`}
                fullWidth
                required
              />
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
              {melewatiBatasHarian && (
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

      {/* Re-export status helper usage check */}
      {metaStatusRekening && null}
    </PageContainer>
  );
};

export default PencairanKantinPage;
