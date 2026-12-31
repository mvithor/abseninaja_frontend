import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Chip,
  CircularProgress,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableFooter,
  TableHead,
  TablePagination,
  TableRow,
  Typography,
} from '@mui/material';
import { IconDownload, IconReceipt, IconRotateClockwise } from '@tabler/icons-react';
import { unduhCsvKantin } from 'src/apps/admin-kantin/eksporCsvKantin';
import Alerts from 'src/components/alerts/Alerts';
import PageContainer from 'src/components/container/PageContainer';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import IsianTanggalString from 'src/components/forms/pemilih/IsianTanggalString';
import TablePaginationActions from 'src/components/table-pagination-actions/TablePaginationActions';
import Bingkai from 'src/components/ui/Bingkai';
import KepalaHalaman from 'src/components/ui/KepalaHalaman';
import 'src/apps/admin-kantin/kantinDesain.css';
import usePesanUang from 'src/apps/admin-kantin/usePesanUang';
import PeringatanTercatat from 'src/apps/admin-kantin/PeringatanTercatat';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import {
  ambilDaftarTransaksi,
  ambilDetailTransaksi,
  prosesReversalTransaksi,
} from 'src/apps/admin-kantin/api';
import {
  BATAS_REVERSAL_KASIR_JAM,
  KUNCI_KANTIN,
  formatRupiah,
  lewatBatasBatalKasir,
  formatWaktu,
  metaJenisTransaksi,
  pesanGalatKantin,
  rentangTanggalQuery,
} from 'src/apps/admin-kantin/kantin';
import ReversalDialog from 'src/apps/admin-kantin/transaksi/ReversalDialog';
import StrukTransaksiDialog from 'src/apps/admin-kantin/transaksi/StrukTransaksiDialog';
import DialogSudahBerhasil from 'src/apps/admin-kantin/DialogSudahBerhasil';
import useMutasiUang from 'src/apps/admin-kantin/useMutasiUang';
import { PESAN_SUDAH_TERCATAT, sasaranReversal } from 'src/apps/admin-kantin/kunciKirim';

const KOLOM = 7;

const TransaksiKantinPage = () => {
  const userId = useSelector((state) => state.user.userId);
  const { unitAktif = true } = useOutletContext() || {};
  const timeZone = useSchoolTimezone();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [jenisTransaksi, setJenisTransaksi] = useState('');
  const [dariTanggal, setDariTanggal] = useState('');
  const [sampaiTanggal, setSampaiTanggal] = useState('');
  // Naik saat filter direset dari luar, supaya isian tidak sah yang masih tertahan di pemilih ikut kosong.
  const [kunciTanggal, setKunciTanggal] = useState(0);

  const [trxDetailId, setTrxDetailId] = useState(null);
  const [targetReversal, setTargetReversal] = useState(null);
  const { success, setSuccess, error, setError, tercatat, setTercatat, kunci: kunciPesan } = usePesanUang();
  const [errorReversal, setErrorReversal] = useState('');

  const paramsQuery = {
    page: page + 1,
    limit: rowsPerPage,
    ...(jenisTransaksi ? { jenis_transaksi: jenisTransaksi } : {}),
    ...rentangTanggalQuery(dariTanggal, sampaiTanggal, timeZone),
  };

  const transaksiQuery = useQuery({
    queryKey: [KUNCI_KANTIN.transaksi, userId, paramsQuery],
    queryFn: () => ambilDaftarTransaksi(paramsQuery),
    placeholderData: keepPreviousData,
  });

  const detailTrxQuery = useQuery({
    queryKey: [KUNCI_KANTIN.detailTransaksi, userId, trxDetailId],
    queryFn: () => ambilDetailTransaksi(trxDetailId),
    enabled: Boolean(trxDetailId),
  });

  const segarkanSesudahReversal = () => {
    queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN.transaksi, userId] });
    queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN.detailTransaksi, userId] });
    queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN.profil, userId] });
    queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN.dompet, userId] });
    queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN.siswa, userId] });
    queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN.rekonsiliasi, userId] });
  };

  const reversalMutation = useMutasiUang({
    jenis: 'reversal',
    kirim: prosesReversalTransaksi,
    sasaranDari: ({ id }) => sasaranReversal(id),
    onDikirim: () => setTercatat(''),
    onBerhasil: (res, { sudahTercatat }) => {
      segarkanSesudahReversal();

      setErrorReversal('');
      setError('');
      if (sudahTercatat) setTercatat(PESAN_SUDAH_TERCATAT.reversal);
      else setSuccess(res?.msg || 'Reversal transaksi berhasil diproses.');
      setTargetReversal(null);
      setTrxDetailId(null);
    },
    onGagal: (err, { belumPasti, pesan }) => {
      if (belumPasti) {
        segarkanSesudahReversal();
        setErrorReversal('');
        setError(pesan);
        return;
      }
      setErrorReversal(pesanGalatKantin(err, 'Gagal memproses reversal transaksi.'));
    },
  });

  const items = transaksiQuery.data?.items || [];
  const total = transaksiQuery.data?.pagination?.total ?? items.length;
  const detailData = detailTrxQuery.data;

  const bolehReversalDetail =
    unitAktif && detailData?.jenis_transaksi === 'BELANJA' && !detailData?.reversal;
  const lewatBatasKasir = bolehReversalDetail && lewatBatasBatalKasir(detailData.dibuat_pada);

  return (
    <PageContainer title="Riwayat Transaksi Kantin" description="Daftar buku besar transaksi kantin dan reversal">
      <Bingkai kelas="ktn">
        <div className="ktn-badan">
          <KepalaHalaman
            judul="Riwayat Transaksi"
            sub={[
              ...(transaksiQuery.data !== undefined && !transaksiQuery.isError ? [`${total} transaksi`] : []),
              `Pembatalan kasir berlaku dalam ${BATAS_REVERSAL_KASIR_JAM} jam sejak transaksi.`,
            ]}
          >
            <Button
              variant="outlined"
              size="small"
              startIcon={<IconDownload size={16} />}
              disabled={items.length === 0}
              onClick={() =>
                unduhCsvKantin({
                  namaBerkas: 'transaksi-unit-kantin.csv',
                  kolom: [
                    { label: 'Waktu', ambil: (r) => formatWaktu(r.dibuat_pada, timeZone) },
                    { label: 'Kode Transaksi', ambil: (r) => r.kode_transaksi },
                    { label: 'Jenis', ambil: (r) => metaJenisTransaksi(r.jenis_transaksi, r.tipe_mutasi).label },
                    { label: 'Murid', ambil: (r) => r.siswa?.nama || '-' },
                    { label: 'NISN', ambil: (r) => r.siswa?.nis || '-' },
                    { label: 'Nominal', ambil: (r) => r.nominal },
                    { label: 'Catatan', ambil: (r) => r.catatan || '' },
                  ],
                  baris: items,
                })
              }
            >
              Unduh CSV
            </Button>
          </KepalaHalaman>

          <Alerts key={kunciPesan} error={error} success={success} />
          <PeringatanTercatat pesan={tercatat} onTutup={() => setTercatat('')} />

          <section className="ktn-kartu">
            <div className="ktn-bilah">
              <div className="ktn-bilah-kiri">
                <CustomSelect
                  size="small"
                  displayEmpty
                  value={jenisTransaksi}
                  onChange={(e) => {
                    setJenisTransaksi(e.target.value);
                    setPage(0);
                  }}
                  sx={{ minWidth: 180 }}
                >
                  <MenuItem value="">Semua Jenis Transaksi</MenuItem>
                  <MenuItem value="BELANJA">Belanja Kasir</MenuItem>
                  <MenuItem value="TOPUP">Top-Up Saldo</MenuItem>
                  <MenuItem value="REVERSAL">Reversal / Koreksi</MenuItem>
                </CustomSelect>

                <IsianTanggalString
                  key={`dari-${kunciTanggal}`}
                  id="filter-dari-tanggal"
                  fullWidth={false}
                  nilai={dariTanggal}
                  onChange={(baru) => {
                    if (baru === dariTanggal) return;
                    setDariTanggal(baru);
                    setPage(0);
                  }}
                  slotProps={{ textField: { size: 'small', label: 'Dari Tanggal', InputLabelProps: { shrink: true } } }}
                />

                <IsianTanggalString
                  key={`sampai-${kunciTanggal}`}
                  id="filter-sampai-tanggal"
                  fullWidth={false}
                  nilai={sampaiTanggal}
                  onChange={(baru) => {
                    if (baru === sampaiTanggal) return;
                    setSampaiTanggal(baru);
                    setPage(0);
                  }}
                  slotProps={{ textField: { size: 'small', label: 'Sampai Tanggal', InputLabelProps: { shrink: true } } }}
                />

                {(jenisTransaksi || dariTanggal || sampaiTanggal) && (
                  <Button
                    size="small"
                    variant="text"
                    onClick={() => {
                      setJenisTransaksi('');
                      setDariTanggal('');
                      setSampaiTanggal('');
                      setKunciTanggal((n) => n + 1);
                      setPage(0);
                    }}
                  >
                    Reset Filter
                  </Button>
                )}
              </div>
            </div>

            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Waktu</TableCell>
                    <TableCell>Kode Transaksi</TableCell>
                    <TableCell align="center">Jenis</TableCell>
                    <TableCell>Murid</TableCell>
                    <TableCell align="right">Nominal</TableCell>
                    <TableCell align="right">Saldo Sesudah</TableCell>
                    <TableCell align="center">Aksi</TableCell>
                  </TableRow>
                </TableHead>
              <TableBody>
                {transaksiQuery.isLoading ? (
                  <TableRow>
                    <TableCell colSpan={KOLOM} align="center" sx={{ py: 5 }}>
                      <CircularProgress />
                    </TableCell>
                  </TableRow>
                ) : transaksiQuery.isError ? (
                  <TableRow>
                    <TableCell colSpan={KOLOM} sx={{ py: 3 }}>
                      <Alert
                        severity="error"
                        action={(
                          <Button color="inherit" size="small" onClick={() => transaksiQuery.refetch()}>
                            Coba lagi
                          </Button>
                        )}
                      >
                        {pesanGalatKantin(transaksiQuery.error, 'Gagal memuat riwayat transaksi.')}
                      </Alert>
                    </TableCell>
                  </TableRow>
                ) : items.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={KOLOM} align="center" sx={{ py: 4 }}>
                      <Typography color="text.secondary">Tidak ada riwayat transaksi yang cocok.</Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  items.map((trx) => {
                    const jenis = metaJenisTransaksi(trx.jenis_transaksi, trx.tipe_mutasi);
                    return (
                      <TableRow key={trx.id} hover>
                        <TableCell>{formatWaktu(trx.dibuat_pada, timeZone)}</TableCell>
                        <TableCell>
                          <Typography variant="body2" fontWeight={600}>
                            {trx.kode_transaksi}
                          </Typography>
                          {trx.reversal && (
                            <Typography variant="caption" color="text.primary">
                              Sudah dibatalkan ({trx.reversal.kode_transaksi})
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell align="center">
                          <Chip size="small" label={jenis.label} color={jenis.color} variant="outlined" />
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2">{trx.siswa?.nama || '-'}</Typography>
                          {trx.siswa?.nis && (
                            <Typography variant="caption" color="text.secondary">
                              NISN: {trx.siswa.nis}
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell align="right">
                          <Typography variant="body2" fontWeight={700}>
                            {jenis.tanda}
                            {formatRupiah(trx.nominal)}
                          </Typography>
                        </TableCell>
                        <TableCell align="right">{formatRupiah(trx.saldo_sesudah)}</TableCell>
                        <TableCell align="center">
                          <Stack direction="row" spacing={0.5} justifyContent="center">
                            <Button
                              size="small"
                              variant="text"
                              startIcon={<IconReceipt size={16} />}
                              onClick={() => setTrxDetailId(trx.id)}
                            >
                              Struk
                            </Button>
                          </Stack>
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

      <StrukTransaksiDialog
        buka={Boolean(trxDetailId)}
        transaksi={detailData}
        isLoading={detailTrxQuery.isLoading}
        timeZone={timeZone}
        aksiTambahan={
          lewatBatasKasir ? (
            <Typography variant="caption" color="text.secondary" sx={{ mr: 'auto' }}>
              Batas pembatalan kasir {BATAS_REVERSAL_KASIR_JAM} jam sudah lewat. Ajukan ke Admin Sekolah.
            </Typography>
          ) : bolehReversalDetail ? (
            <Button
              color="warning"
              variant="outlined"
              startIcon={<IconRotateClockwise size={18} />}
              onClick={() => {
                setErrorReversal('');
                setTargetReversal(detailData);
              }}
            >
              Reversal Transaksi
            </Button>
          ) : null
        }
        onTutup={() => setTrxDetailId(null)}
      />

      <ReversalDialog
        buka={Boolean(targetReversal)}
        transaksi={targetReversal}
        sibuk={reversalMutation.isPending}
        errorServer={errorReversal}
        onKirim={(payload) => reversalMutation.ajukan({ id: targetReversal.id, payload })}
        onTutup={() => setTargetReversal(null)}
      />

      <DialogSudahBerhasil mutasi={reversalMutation} />
    </PageContainer>
  );
};

export default TransaksiKantinPage;
