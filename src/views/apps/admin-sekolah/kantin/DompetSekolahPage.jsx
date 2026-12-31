import { useState } from 'react';
import PropTypes from 'prop-types';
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
import { IconAdjustmentsHorizontal, IconCash, IconEye, IconKey, IconLockOpen } from '@tabler/icons-react';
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
  AturLimitDialog,
  AturPinDialog,
  DetailDompetDialog,
  TopupDompetDialog,
} from 'src/apps/admin-kantin/dompet/DompetAksiDialogs';
import ResetPinSekolahDialog from 'src/apps/admin-sekolah/kantin/dompet/ResetPinSekolahDialog';
import {
  ambilDetailDompetSekolah,
  ambilPengaturanKantinSekolah,
  cariSiswaDompetSekolah,
  prosesTopupSekolah,
  resetPinSekolah,
  simpanLimitSekolah,
  simpanPinSekolah,
} from 'src/apps/admin-sekolah/kantin/api';
import {
  KUNCI_KANTIN_SEKOLAH,
  formatRupiah,
  metaStatusDompet,
  pesanGalatKantin,
} from 'src/apps/admin-sekolah/kantin/kantinSekolah';
import useKirimSekali from 'src/apps/admin-kantin/useKirimSekali';
import DialogSudahBerhasil from 'src/apps/admin-kantin/DialogSudahBerhasil';
import useMutasiUang from 'src/apps/admin-kantin/useMutasiUang';
import { ISI_SALDO_DARING_DIRILIS } from 'src/apps/admin-kantin/isiSaldoDaring';
import { PESAN_SUDAH_TERCATAT, sasaranTopup } from 'src/apps/admin-kantin/kunciKirim';
import { OPSI_MUTASI_TANPA_JEDA } from 'src/utils/hasilTidakPasti';

const KOLOM = 6;

/** `isiSaldoDaring` hanya diisi uji; halaman selalu mengikuti sakelarnya. */
const DompetSekolahPage = ({ isiSaldoDaring = ISI_SALDO_DARING_DIRILIS }) => {
  const userId = useSelector((state) => state.user.userId);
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
    queryKey: [KUNCI_KANTIN_SEKOLAH.siswa, userId, paramsQuery],
    queryFn: () => cariSiswaDompetSekolah(paramsQuery),
    placeholderData: keepPreviousData,
  });

  const detailDompetQuery = useQuery({
    queryKey: [KUNCI_KANTIN_SEKOLAH.dompet, userId, siswaDetailId],
    queryFn: () => ambilDetailDompetSekolah({ siswa_id: siswaDetailId }),
    enabled: Boolean(siswaDetailId),
  });

  const pengaturanQuery = useQuery({
    queryKey: [KUNCI_KANTIN_SEKOLAH.pengaturan, userId],
    queryFn: ambilPengaturanKantinSekolah,
  });
  const topupTunaiDitutup = pengaturanQuery.data?.topup_tunai_ditutup === true;
  // Tombol Top-Up tunai hanya tampil bila pengaturan sekolah sudah pasti terbuka (topup_tunai_ditutup === false).
  const bolehTopupTunai =
    !pengaturanQuery.isLoading &&
    !pengaturanQuery.isError &&
    pengaturanQuery.data?.topup_tunai_ditutup === false;

  const segarkanCache = () => {
    queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN_SEKOLAH.siswa, userId] });
    queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN_SEKOLAH.dompet, userId] });
    queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN_SEKOLAH.transaksi, userId] });
    queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN_SEKOLAH.rekonsiliasi, userId] });
  };

  const buatMutasi = (mutationFn, pesanBerhasil, pesanGagal) => ({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationFn,
    onSuccess: (res) => {
      segarkanCache();
      setErrorDialog('');
      setError('');
      setSuccess(res?.msg || pesanBerhasil);
      setAksi({ jenis: null, item: null });
    },
    onError: (err) => setErrorDialog(pesanGalatKantin(err, pesanGagal)),
  });

  const topupMutation = useMutasiUang({
    jenis: 'topup',
    kirim: prosesTopupSekolah,
    sasaranDari: sasaranTopup,
    onDikirim: () => setTercatat(''),
    onBerhasil: (res, { sudahTercatat }) => {
      segarkanCache();
      setErrorDialog('');
      setError('');
      if (sudahTercatat) setTercatat(PESAN_SUDAH_TERCATAT.topup);
      else setSuccess(res?.msg || 'Top-up saldo murid berhasil dicatat.');
      setAksi({ jenis: null, item: null });
    },
    onGagal: (err, { belumPasti, pesan }) => {
      if (belumPasti) {
        segarkanCache();
        setErrorDialog('');
        setError(pesan);
        return;
      }
      setErrorDialog(pesanGalatKantin(err, 'Gagal memproses top-up saldo murid.'));
    },
  });
  const pinMutation = useKirimSekali(
    buatMutasi(simpanPinSekolah, 'PIN dompet murid berhasil disimpan.', 'Gagal menyimpan PIN dompet murid.'),
  );
  const resetPinMutation = useKirimSekali(
    buatMutasi(resetPinSekolah, 'PIN dompet murid berhasil direset.', 'Gagal mereset PIN dompet murid.'),
  );
  const limitMutation = useKirimSekali(
    buatMutasi(simpanLimitSekolah, 'Limit harian dompet berhasil diperbarui.', 'Gagal menyimpan limit belanja harian.'),
  );

  const bukaAksi = (jenis, item) => {
    setErrorDialog('');
    setAksi({ jenis, item });
  };

  const items = siswaQuery.data?.items || [];
  const total = siswaQuery.data?.pagination?.total ?? items.length;
  const baseIndex = page * rowsPerPage;

  return (
    <PageContainer title="Dompet & Reset PIN Murid" description="Kelola saldo dompet, limit harian, dan reset PIN murid">
      <Bingkai kelas="ktn">
        <div className="ktn-badan">
          <KepalaHalaman
            judul="Dompet & PIN Murid"
            sub={['Kelola saldo dompet, batas belanja harian, serta reset PIN murid yang lupa.']}
          />

          <Alerts key={kunciPesan} error={error} success={success} />
          <PeringatanTercatat pesan={tercatat} onTutup={() => setTercatat('')} />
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
          {topupTunaiDitutup && (
            <Alert severity="info">
              {isiSaldoDaring
                ? 'Isi saldo tunai sekolah ini sedang ditutup karena Payment Gateway aktif. Pengisian saldo dilakukan oleh Wali melalui Portal atau Aplikasi Wali.'
                : 'Isi saldo tunai sekolah ini sedang ditutup. Buka lagi di halaman Pencairan & Rekonsiliasi supaya saldo murid dapat diisi.'}
            </Alert>
          )}

          <section className="ktn-kartu">
            <div className="ktn-kartu-judul">
              <div>
                <h2>Daftar dompet murid</h2>
                <p>Gunakan pencarian nama atau NISN untuk melihat saldo, mengatur batas harian, atau mereset PIN.</p>
              </div>
            </div>

            <div className="ktn-bilah">
              <div className="ktn-bilah-kiri">
                <KolomCari
                  nilai={searchQuery}
                  onUbah={(q) => {
                    setSearchQuery(q);
                    setPage(0);
                  }}
                  petunjuk="Cari nama atau NISN..."
                  label="Cari nama atau NISN"
                />
                <CustomSelect
                  size="small"
                  displayEmpty
                  value={statusSiswa}
                  onChange={(e) => {
                    setStatusSiswa(e.target.value);
                    setPage(0);
                  }}
                  sx={{ minWidth: 168 }}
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
                    const sudahPunyaPin = Boolean(siswa.dompet?.punya_pin);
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
                                onClick={() => bukaAksi('topup', siswa)}
                              >
                                Top-Up
                              </Button>
                            )}
                            {!sudahPunyaPin ? (
                              <Button
                                size="small"
                                variant="outlined"
                                startIcon={<IconKey size={16} />}
                                onClick={() => bukaAksi('pin', siswa)}
                              >
                                Atur PIN
                              </Button>
                            ) : (
                              <Button
                                size="small"
                                variant="outlined"
                                color="warning"
                                startIcon={<IconLockOpen size={16} />}
                                onClick={() => bukaAksi('resetPin', siswa)}
                              >
                                Reset PIN
                              </Button>
                            )}
                            <Button
                              size="small"
                              variant="outlined"
                              color="secondary"
                              startIcon={<IconAdjustmentsHorizontal size={16} />}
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

      <ResetPinSekolahDialog
        buka={aksi.jenis === 'resetPin'}
        siswa={aksi.item}
        sibuk={resetPinMutation.isPending}
        errorServer={errorDialog}
        onKirim={(payload) => resetPinMutation.mutate({ siswaId: aksi.item.id, payload })}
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

DompetSekolahPage.propTypes = {
  isiSaldoDaring: PropTypes.bool,
};

export default DompetSekolahPage;
