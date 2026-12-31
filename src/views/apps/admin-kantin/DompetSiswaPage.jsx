import { useState } from 'react';
import PropTypes from 'prop-types';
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
import { IconAdjustmentsHorizontal, IconCash, IconEye, IconKey } from '@tabler/icons-react';
import Alerts from 'src/components/alerts/Alerts';
import PageContainer from 'src/components/container/PageContainer';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import TablePaginationActions from 'src/components/table-pagination-actions/TablePaginationActions';
import Bingkai from 'src/components/ui/Bingkai';
import KepalaHalaman from 'src/components/ui/KepalaHalaman';
import { KolomCari } from 'src/components/ui/Alat';
import 'src/apps/admin-kantin/kantinDesain.css';
import useDebouncedValue from 'src/hooks/useDebouncedValue';
import usePesanUang from 'src/apps/admin-kantin/usePesanUang';
import PeringatanTercatat from 'src/apps/admin-kantin/PeringatanTercatat';
import {
  ambilDetailDompet,
  ambilRingkasanPencairan,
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
import DialogSudahBerhasil from 'src/apps/admin-kantin/DialogSudahBerhasil';
import useMutasiUang from 'src/apps/admin-kantin/useMutasiUang';
import { ISI_SALDO_DARING_DIRILIS } from 'src/apps/admin-kantin/isiSaldoDaring';
import { PESAN_SUDAH_TERCATAT, sasaranTopup } from 'src/apps/admin-kantin/kunciKirim';
import { OPSI_MUTASI_TANPA_JEDA } from 'src/utils/hasilTidakPasti';

const KOLOM = 6;

/** `isiSaldoDaring` hanya diisi uji; halaman selalu mengikuti sakelarnya. */
const DompetSiswaPage = ({ isiSaldoDaring = ISI_SALDO_DARING_DIRILIS }) => {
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

  const ringkasanPencairanQuery = useQuery({
    queryKey: [KUNCI_KANTIN.ringkasanPencairan, userId],
    queryFn: ambilRingkasanPencairan,
  });
  const topupTunaiDitutup = ringkasanPencairanQuery.data?.topup_tunai_ditutup === true;
  // Tombol Top-Up tunai hanya tampil bila status sekolah sudah pasti terbuka (topup_tunai_ditutup === false).
  const bolehTopupTunai =
    !ringkasanPencairanQuery.isLoading &&
    !ringkasanPencairanQuery.isError &&
    ringkasanPencairanQuery.data?.topup_tunai_ditutup === false;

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
    onDikirim: () => setTercatat(''),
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
      <Bingkai kelas="ktn">
        <div className="ktn-badan">
          <KepalaHalaman
            judul={topupTunaiDitutup ? 'Dompet Murid' : 'Dompet Murid & Top-Up'}
            sub={[
              ...(siswaQuery.data !== undefined && !siswaQuery.isError ? [`${total} murid`] : []),
              topupTunaiDitutup
                ? 'Pantau saldo, status dompet, PIN transaksi, dan batas belanja harian murid.'
                : 'Kelola saldo, top-up loket, PIN transaksi, dan batas belanja harian murid.',
            ]}
          />

          <Alerts key={kunciPesan} error={error} success={success} />
          <PeringatanTercatat pesan={tercatat} onTutup={() => setTercatat('')} />
          {ringkasanPencairanQuery.isError && (
            <Alert
              severity="error"
              action={(
                <Button color="inherit" size="small" onClick={() => ringkasanPencairanQuery.refetch()}>
                  Coba lagi
                </Button>
              )}
            >
              {pesanGalatKantin(ringkasanPencairanQuery.error, 'Gagal memeriksa status jalur isi saldo tunai sekolah.')}
            </Alert>
          )}
          {topupTunaiDitutup && (
            <Alert severity="info">
              {isiSaldoDaring
                ? 'Isi saldo tunai ditutup untuk sekolah ini karena Payment Gateway aktif. Pengisian saldo murid dilakukan oleh Wali melalui Portal atau Aplikasi Wali.'
                : 'Isi saldo tunai ditutup untuk sekolah ini. Hubungi Admin Sekolah untuk membukanya lagi.'}
            </Alert>
          )}

          <section className="ktn-kartu">
            <div className="ktn-bilah">
              <div className="ktn-bilah-kiri">
                <KolomCari
                  nilai={searchQuery}
                  onUbah={(val) => {
                    setSearchQuery(val);
                    setPage(0);
                  }}
                  petunjuk="Cari nama atau NISN..."
                  label="Cari nama atau NISN murid"
                />
                <CustomSelect
                  size="small"
                  displayEmpty
                  value={statusSiswa}
                  onChange={(e) => {
                    setStatusSiswa(e.target.value);
                    setPage(0);
                  }}
                  sx={{ minWidth: 170 }}
                >
                  <MenuItem value="">Semua Status</MenuItem>
                  <MenuItem value="aktif">Murid Aktif</MenuItem>
                  <MenuItem value="nonaktif">Nonaktif</MenuItem>
                  <MenuItem value="mutasi_keluar">Mutasi Keluar</MenuItem>
                  <MenuItem value="alumni">Alumni</MenuItem>
                </CustomSelect>
              </div>
            </div>

            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>No</TableCell>
                    <TableCell>Murid</TableCell>
                    <TableCell align="right">Saldo</TableCell>
                    <TableCell align="right">Limit Harian</TableCell>
                    <TableCell align="center">Status Dompet</TableCell>
                    <TableCell align="center">Aksi</TableCell>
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
                    <TableCell colSpan={KOLOM} sx={{ py: 3 }}>
                      <Alert
                        severity="error"
                        action={(
                          <Button color="inherit" size="small" onClick={() => siswaQuery.refetch()}>
                            Coba lagi
                          </Button>
                        )}
                      >
                        {pesanGalatKantin(siswaQuery.error, 'Gagal memuat daftar murid.')}
                      </Alert>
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
                            {bolehTopupTunai && (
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
                            )}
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
          </section>
        </div>
      </Bingkai>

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

      <DialogSudahBerhasil mutasi={topupMutation} />
    </PageContainer>
  );
};

DompetSiswaPage.propTypes = {
  isiSaldoDaring: PropTypes.bool,
};

export default DompetSiswaPage;
