import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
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
  Typography,
} from '@mui/material';
import { IconAdjustmentsHorizontal, IconCash, IconEye, IconKey } from '@tabler/icons-react';
import Alerts from 'src/components/alerts/Alerts';
import SearchButton from 'src/components/button-group/SearchButton';
import PageContainer from 'src/components/container/PageContainer';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import ParentCard from 'src/components/shared/ParentCard';
import TablePaginationActions from 'src/components/table-pagination-actions/TablePaginationActions';
import useDebouncedValue from 'src/hooks/useDebouncedValue';
import usePesanUang from 'src/apps/admin-kantin/usePesanUang';
import PeringatanTercatat from 'src/apps/admin-kantin/PeringatanTercatat';
import {
  ambilDetailDompet,
  cariSiswaDompet,
  prosesTopupSaldo,
  simpanLimitHarian,
  simpanPinDompet,
} from 'src/apps/admin-kantin/api';
import {
  AturLimitDialog,
  AturPinDialog,
  DetailDompetDialog,
  TopupDompetDialog,
} from 'src/apps/admin-kantin/dompet/DompetAksiDialogs';
import { KUNCI_KANTIN, formatRupiah, metaStatusDompet, pesanGalatKantin } from 'src/apps/admin-kantin/kantin';
import useKirimSekali from 'src/apps/admin-kantin/useKirimSekali';
import useMutasiUang from 'src/apps/admin-kantin/useMutasiUang';
import { PESAN_SUDAH_TERCATAT, sasaranTopup } from 'src/apps/admin-kantin/kunciKirim';
import { OPSI_MUTASI_TANPA_JEDA } from 'src/utils/hasilTidakPasti';

const KOLOM = 6;

const DompetSiswaPage = () => {
  const userId = useSelector((state) => state.user.userId);
  const { unitAktif = true } = useOutletContext() || {};
  const queryClient = useQueryClient();

  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusSiswa, setStatusSiswa] = useState('aktif');
  const qDebounced = useDebouncedValue(searchQuery, 300);

  const { success, setSuccess, error, setError, tercatat, setTercatat, kunci: kunciPesan } = usePesanUang();
  const [errorDialog, setErrorDialog] = useState('');
  const [aksi, setAksi] = useState({ jenis: null, item: null });
  const [siswaDetailId, setSiswaDetailId] = useState(null);

  const paramsQuery = {
    page: page + 1,
    limit: rowsPerPage,
    ...(qDebounced.trim() ? { q: qDebounced.trim() } : {}),
    ...(statusSiswa ? { status: statusSiswa } : {}),
  };

  const siswaQuery = useQuery({
    queryKey: [KUNCI_KANTIN.siswa, userId, paramsQuery],
    queryFn: () => cariSiswaDompet(paramsQuery),
    placeholderData: keepPreviousData,
  });

  const detailDompetQuery = useQuery({
    queryKey: [KUNCI_KANTIN.dompet, userId, siswaDetailId],
    queryFn: () => ambilDetailDompet({ siswa_id: siswaDetailId }),
    enabled: Boolean(siswaDetailId),
  });

  const segarkanCacheDompet = () => {
    queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN.siswa, userId] });
    queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN.dompet, userId] });
    queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN.transaksi, userId] });
    queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN.rekonsiliasi, userId] });
  };

  const topupMutation = useMutasiUang({
    jenis: 'topup',
    kirim: prosesTopupSaldo,
    sasaranDari: sasaranTopup,
    onBerhasil: (res, { sudahTercatat }) => {
      segarkanCacheDompet();
      setErrorDialog('');
      setError('');
      if (sudahTercatat) setTercatat(PESAN_SUDAH_TERCATAT.topup);
      else setSuccess(res?.msg || 'Top-up saldo murid berhasil dicatat.');
      setAksi({ jenis: null, item: null });
    },
    onGagal: (err, { belumPasti, pesan }) => {
      if (belumPasti) {
        segarkanCacheDompet();
        setErrorDialog('');
        setError(pesan);
        return;
      }
      setErrorDialog(pesanGalatKantin(err, 'Gagal memproses top-up saldo murid.'));
    },
  });

  const pinMutation = useKirimSekali({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationFn: simpanPinDompet,
    onSuccess: (res) => {
      segarkanCacheDompet();
      setErrorDialog('');
      setError('');
      setSuccess(res?.msg || 'PIN dompet murid berhasil disimpan.');
      setAksi({ jenis: null, item: null });
    },
    onError: (err) => setErrorDialog(pesanGalatKantin(err, 'Gagal menyimpan PIN dompet murid.')),
  });

  const limitMutation = useKirimSekali({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationFn: simpanLimitHarian,
    onSuccess: (res) => {
      segarkanCacheDompet();
      setErrorDialog('');
      setError('');
      setSuccess(res?.msg || 'Limit belanja harian berhasil diperbarui.');
      setAksi({ jenis: null, item: null });
    },
    onError: (err) => setErrorDialog(pesanGalatKantin(err, 'Gagal menyimpan limit belanja harian.')),
  });

  const items = siswaQuery.data?.items || [];
  const total = siswaQuery.data?.pagination?.total ?? items.length;
  const baseIndex = page * rowsPerPage;

  const bukaAksi = (jenis, item) => {
    setErrorDialog('');
    setAksi({ jenis, item });
  };

  return (
    <PageContainer title="Dompet Murid & Top-Up" description="Kelola saldo, top-up loket, PIN, dan limit harian murid">
      <ParentCard title="Dompet Murid & Top-Up Loket">
        <Alerts key={kunciPesan} error={error} success={success} />
        <PeringatanTercatat pesan={tercatat} onTutup={() => setTercatat('')} />

        <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1.5, mb: 2 }}>
          <SearchButton
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(0);
            }}
            placeholder="Cari nama atau NISN..."
          />
          <CustomSelect
            size="small"
            displayEmpty
            value={statusSiswa}
            onChange={(e) => {
              setStatusSiswa(e.target.value);
              setPage(0);
            }}
            sx={{ minWidth: 160 }}
          >
            <MenuItem value="">Semua Status</MenuItem>
            <MenuItem value="aktif">Murid Aktif</MenuItem>
            <MenuItem value="nonaktif">Nonaktif</MenuItem>
            <MenuItem value="mutasi_keluar">Mutasi Keluar</MenuItem>
            <MenuItem value="alumni">Alumni</MenuItem>
          </CustomSelect>
        </Box>

        <Paper variant="outlined">
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>
                    <Typography variant="h6" sx={{ fontSize: '1rem' }}>
                      No
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="h6" sx={{ fontSize: '1rem' }}>
                      Murid
                    </Typography>
                  </TableCell>
                  <TableCell align="right">
                    <Typography variant="h6" sx={{ fontSize: '1rem' }}>
                      Saldo
                    </Typography>
                  </TableCell>
                  <TableCell align="right">
                    <Typography variant="h6" sx={{ fontSize: '1rem' }}>
                      Limit Harian
                    </Typography>
                  </TableCell>
                  <TableCell align="center">
                    <Typography variant="h6" sx={{ fontSize: '1rem' }}>
                      Status Dompet
                    </Typography>
                  </TableCell>
                  <TableCell align="center">
                    <Typography variant="h6" sx={{ fontSize: '1rem' }}>
                      Aksi
                    </Typography>
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {siswaQuery.isLoading ? (
                  <TableRow>
                    <TableCell colSpan={KOLOM} align="center" sx={{ py: 5 }}>
                      <CircularProgress />
                    </TableCell>
                  </TableRow>
                ) : siswaQuery.isError ? (
                  <TableRow>
                    <TableCell colSpan={KOLOM} align="center" sx={{ py: 4 }}>
                      <Typography color="error">
                        {pesanGalatKantin(siswaQuery.error, 'Gagal memuat daftar murid.')}
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : items.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={KOLOM} align="center" sx={{ py: 4 }}>
                      <Typography color="text.secondary">Murid tidak ditemukan.</Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  items.map((siswa, idx) => {
                    const statusDompet = metaStatusDompet(siswa.dompet);
                    const punyaLimit =
                      siswa.dompet?.limit_harian !== null && siswa.dompet?.limit_harian !== undefined;
                    return (
                      <TableRow key={siswa.id} hover>
                        <TableCell>{baseIndex + idx + 1}</TableCell>
                        <TableCell>
                          <Typography variant="body2" fontWeight={600}>
                            {siswa.nama || '-'}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            NISN: {siswa.nis || '-'} {siswa.kelas ? `· ${siswa.kelas}` : ''}
                          </Typography>
                        </TableCell>
                        <TableCell align="right">
                          <Typography variant="body2" fontWeight={700}>
                            {formatRupiah(siswa.dompet?.saldo ?? 0)}
                          </Typography>
                        </TableCell>
                        <TableCell align="right">
                          {punyaLimit ? formatRupiah(siswa.dompet.limit_harian) : 'Tanpa Batas'}
                        </TableCell>
                        <TableCell align="center">
                          <Chip size="small" label={statusDompet.label} color={statusDompet.color} />
                        </TableCell>
                        <TableCell align="center">
                          <Stack direction="row" spacing={0.5} justifyContent="center" flexWrap="wrap" useFlexGap>
                            <Button
                              size="small"
                              variant="text"
                              startIcon={<IconEye size={16} />}
                              disabled={!unitAktif}
                              onClick={() => setSiswaDetailId(siswa.id)}
                            >
                              Detail
                            </Button>
                            <Button
                              size="small"
                              variant="outlined"
                              color="success"
                              startIcon={<IconCash size={16} />}
                              disabled={!unitAktif}
                              onClick={() => bukaAksi('topup', siswa)}
                            >
                              Top-Up
                            </Button>
                            <Button
                              size="small"
                              variant="outlined"
                              startIcon={<IconKey size={16} />}
                              disabled={!unitAktif}
                              onClick={() => bukaAksi('pin', siswa)}
                            >
                              PIN
                            </Button>
                            <Button
                              size="small"
                              variant="outlined"
                              color="secondary"
                              startIcon={<IconAdjustmentsHorizontal size={16} />}
                              disabled={!unitAktif}
                              onClick={() => bukaAksi('limit', siswa)}
                            >
                              Limit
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
                    rowsPerPageOptions={[10, 25, 50]}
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

      <TopupDompetDialog
        buka={aksi.jenis === 'topup'}
        siswa={aksi.item}
        dompet={aksi.item?.dompet}
        sibuk={topupMutation.isPending}
        errorServer={errorDialog}
        onKirim={topupMutation.ajukan}
        onTutup={() => setAksi({ jenis: null, item: null })}
      />

      <AturPinDialog
        buka={aksi.jenis === 'pin'}
        siswa={aksi.item}
        dompet={aksi.item?.dompet}
        sibuk={pinMutation.isPending}
        errorServer={errorDialog}
        onKirim={(payload) => pinMutation.mutate({ siswaId: aksi.item.id, payload })}
        onTutup={() => setAksi({ jenis: null, item: null })}
      />

      <AturLimitDialog
        buka={aksi.jenis === 'limit'}
        siswa={aksi.item}
        dompet={aksi.item?.dompet}
        sibuk={limitMutation.isPending}
        errorServer={errorDialog}
        onKirim={(payload) => limitMutation.mutate({ siswaId: aksi.item.id, payload })}
        onTutup={() => setAksi({ jenis: null, item: null })}
      />

      <DetailDompetDialog
        buka={Boolean(siswaDetailId)}
        detail={detailDompetQuery.data}
        isLoading={detailDompetQuery.isLoading}
        errorMessage={
          detailDompetQuery.isError ? pesanGalatKantin(detailDompetQuery.error, 'Gagal memuat detail dompet.') : ''
        }
        onCobaLagi={() => detailDompetQuery.refetch()}
        onTutup={() => setSiswaDetailId(null)}
      />
    </PageContainer>
  );
};

export default DompetSiswaPage;
