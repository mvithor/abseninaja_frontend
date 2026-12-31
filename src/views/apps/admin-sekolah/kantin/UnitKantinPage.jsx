import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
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
  Tooltip,
  Typography,
} from '@mui/material';
import { IconEdit, IconToolsKitchen2, IconUsers } from '@tabler/icons-react';
import Alerts from 'src/components/alerts/Alerts';
import PageContainer from 'src/components/container/PageContainer';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import TablePaginationActions from 'src/components/table-pagination-actions/TablePaginationActions';
import Bingkai from 'src/components/ui/Bingkai';
import KepalaHalaman from 'src/components/ui/KepalaHalaman';
import KartuAngka from 'src/components/ui/KartuAngka';
import { KolomCari } from 'src/components/ui/Alat';
import { TombolTambah } from 'src/apps/admin-sekolah/data-sekolah/bagian';
import 'src/apps/admin-kantin/kantinDesain.css';
import useDebouncedValue from 'src/hooks/useDebouncedValue';
import usePesanAlert from 'src/hooks/usePesanAlert';
import {
  ambilDaftarAkunAdminKantin,
  ambilDaftarUnitKantin,
  buatUnitKantin,
  ubahUnitKantin,
} from 'src/apps/admin-sekolah/kantin/api';
import {
  KUNCI_KANTIN_SEKOLAH,
  formatRupiah,
  labelJenisUnitKantin,
  metaStatusUnit,
  pesanGalatKantin,
  petakanOpsiAdminKantin,
} from 'src/apps/admin-sekolah/kantin/kantinSekolah';
import MenuUnitDialog from 'src/apps/admin-sekolah/kantin/unit/MenuUnitDialog';
import UnitKantinFormDialog from 'src/apps/admin-sekolah/kantin/unit/UnitKantinFormDialog';
import { OPSI_MUTASI_TANPA_JEDA } from 'src/utils/hasilTidakPasti';
import useKirimSekali from 'src/apps/admin-kantin/useKirimSekali';

const KOLOM = 7;

const UnitKantinPage = () => {
  const userId = useSelector((state) => state.user.userId);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const qDebounced = useDebouncedValue(searchQuery, 300);

  const [success, setSuccess, kunciSukses] = usePesanAlert('');
  const [error, setError, kunciError] = usePesanAlert('');
  const [errorDialog, setErrorDialog] = useState('');
  const [dialogForm, setDialogForm] = useState({ buka: false, mode: 'buat', awal: null });
  const [unitLihatMenu, setUnitLihatMenu] = useState(null);

  const paramsQuery = {
    page: page + 1,
    limit: rowsPerPage,
    ...(qDebounced.trim() ? { q: qDebounced.trim() } : {}),
    ...(statusFilter !== '' ? { is_aktif: statusFilter === 'aktif' } : {}),
  };

  const unitQuery = useQuery({
    queryKey: [KUNCI_KANTIN_SEKOLAH.unit, userId, paramsQuery],
    queryFn: () => ambilDaftarUnitKantin(paramsQuery),
    placeholderData: keepPreviousData,
  });

  // Muat daftar unit tanpa filter untuk pemetaan penautan akun admin kantin secara akurat.
  const semuaUnitQuery = useQuery({
    queryKey: [KUNCI_KANTIN_SEKOLAH.unit, userId, 'semua-tautan'],
    queryFn: () => ambilDaftarUnitKantin({ page: 1, limit: 100 }),
  });

  const akunQuery = useQuery({
    queryKey: [KUNCI_KANTIN_SEKOLAH.akunAdmin, userId],
    queryFn: ambilDaftarAkunAdminKantin,
  });

  const simpanMutation = useKirimSekali({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationFn: (payload) =>
      dialogForm.mode === 'ubah' && dialogForm.awal
        ? ubahUnitKantin({ id: dialogForm.awal.id, payload })
        : buatUnitKantin(payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN_SEKOLAH.unit, userId] });
      queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN_SEKOLAH.rekonsiliasi, userId] });
      setErrorDialog('');
      setError('');
      setSuccess(res?.msg || 'Data unit kantin berhasil disimpan.');
      setDialogForm({ buka: false, mode: 'buat', awal: null });
    },
    onError: (err) => {
      setErrorDialog(pesanGalatKantin(err, 'Gagal menyimpan data unit kantin.'));
    },
  });

  const items = unitQuery.data?.items || [];
  const total = unitQuery.data?.pagination?.total ?? items.length;
  const baseIndex = page * rowsPerPage;

  const opsiAdmin = petakanOpsiAdminKantin({
    akunList: akunQuery.data || [],
    kantinList: semuaUnitQuery.data?.items || items,
    kantinDieditId: dialogForm.mode === 'ubah' ? dialogForm.awal?.id : null,
  });

  const semuaUnit = semuaUnitQuery.data?.items || items;
  const jumlahAktif = semuaUnit.filter((u) => u.is_aktif).length;
  const jumlahTanpaPengelola = semuaUnit.filter((u) => !u.admin_pengelola).length;
  const totalMengendap = semuaUnit.reduce((acc, u) => acc + Number(u.saldo_mengendap || 0), 0);

  return (
    <PageContainer title="Unit Kantin Sekolah" description="Kelola unit kantin dan penautan akun pengelola">
      <Bingkai kelas="ktn">
        <div className="ktn-badan">
          <KepalaHalaman
            judul="Unit Kantin Sekolah"
            sub={['Kelola unit kantin, penautan akun pengelola, dan pantau saldo mengendap.']}
          >
            <button
              type="button"
              className="btn"
              onClick={() => navigate('/dashboard/admin-sekolah/admin-kantin')}
            >
              <IconUsers size={17} />
              Kelola akun admin kantin
            </button>
            <TombolTambah
              label="Tambah unit kantin"
              onClick={() => {
                setErrorDialog('');
                setDialogForm({ buka: true, mode: 'buat', awal: null });
              }}
            />
          </KepalaHalaman>

          <Alerts key={`${kunciSukses}-${kunciError}`} error={error} success={success} />

          <div className="ktn-kpi">
            <KartuAngka
              label="Jumlah unit"
              angka={semuaUnitQuery.isError ? '-' : semuaUnit.length}
              keterangan={semuaUnitQuery.isError ? 'Gagal memuat ringkasan' : `${jumlahAktif} unit aktif`}
            />
            <KartuAngka
              label="Unit aktif"
              angka={semuaUnitQuery.isError ? '-' : jumlahAktif}
              keterangan={semuaUnitQuery.isError ? 'Muat ulang untuk cek' : `${Math.max(0, semuaUnit.length - jumlahAktif)} nonaktif`}
            />
            <KartuAngka
              label="Total saldo mengendap"
              angka={semuaUnitQuery.isError ? '-' : formatRupiah(totalMengendap)}
              keterangan="Di seluruh unit kantin"
            />
            <KartuAngka
              label="Belum ada pengelola"
              angka={semuaUnitQuery.isError ? '-' : jumlahTanpaPengelola}
              keterangan={
                semuaUnitQuery.isError
                  ? 'Gagal memuat data tautan'
                  : jumlahTanpaPengelola === 0
                    ? 'Semua unit sudah tertaut'
                    : 'Perlu ditautkan akun admin kantin'
              }
            />
          </div>
          {semuaUnitQuery.isError && (
            <Alert
              severity="error"
              action={
                <Button color="inherit" size="small" onClick={() => semuaUnitQuery.refetch()}>
                  Coba lagi
                </Button>
              }
            >
              {pesanGalatKantin(semuaUnitQuery.error, 'Gagal memuat ringkasan unit kantin.')}
            </Alert>
          )}

          <section className="ktn-kartu">
            <div className="ktn-kartu-judul">
              <div>
                <h2>Daftar unit kantin</h2>
                <p>Klik ikon garpu untuk melihat katalog menu unit atau ikon pensil untuk mengubah data unit.</p>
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
                  petunjuk="Cari nama unit kantin..."
                  label="Cari nama unit kantin"
                />
                <CustomSelect
                  size="small"
                  displayEmpty
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(0);
                  }}
                  sx={{ minWidth: 168 }}
                >
                  <MenuItem value="">Semua Status</MenuItem>
                  <MenuItem value="aktif">Unit Aktif</MenuItem>
                  <MenuItem value="nonaktif">Unit Nonaktif</MenuItem>
                </CustomSelect>
              </div>
            </div>

            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>No</TableCell>
                    <TableCell>Unit Kantin</TableCell>
                    <TableCell>Admin Pengelola</TableCell>
                    <TableCell>Penanggung Jawab</TableCell>
                    <TableCell align="right">Saldo Mengendap</TableCell>
                    <TableCell align="center">Status</TableCell>
                    <TableCell align="center">Aksi</TableCell>
                  </TableRow>
                </TableHead>
              <TableBody>
                {unitQuery.isLoading ? (
                  <TableRow>
                    <TableCell colSpan={KOLOM} align="center" sx={{ py: 5 }}>
                      <CircularProgress />
                    </TableCell>
                  </TableRow>
                ) : unitQuery.isError ? (
                  <TableRow>
                    <TableCell colSpan={KOLOM} sx={{ py: 2.5 }}>
                      <Alert
                        severity="error"
                        action={
                          <Button color="inherit" size="small" onClick={() => unitQuery.refetch()}>
                            Coba lagi
                          </Button>
                        }
                      >
                        {pesanGalatKantin(unitQuery.error, 'Gagal memuat daftar unit kantin.')}
                      </Alert>
                    </TableCell>
                  </TableRow>
                ) : items.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={KOLOM} align="center" sx={{ py: 4 }}>
                      <Typography color="text.secondary">
                        Belum ada unit kantin terdaftar. Klik &ldquo;Tambah Unit Kantin&rdquo; untuk memulai.
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  items.map((unit, idx) => {
                    const status = metaStatusUnit(unit.is_aktif);
                    const pengelola = unit.admin_pengelola;
                    return (
                      <TableRow key={unit.id} hover>
                        <TableCell>{baseIndex + idx + 1}</TableCell>
                        <TableCell>
                          <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                            <Typography variant="subtitle2" fontWeight={600}>
                              {unit.nama_kantin}
                            </Typography>
                            <Chip
                              size="small"
                              label={labelJenisUnitKantin(unit.jenis_unit)}
                              color={unit.jenis_unit === 'KOPERASI' ? 'info' : 'default'}
                              variant="outlined"
                            />
                          </Stack>
                          <Typography variant="caption" color="text.secondary">
                            {unit.lokasi || 'Lokasi belum diisi'}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          {pengelola ? (
                            <Box>
                              <Typography variant="body2" fontWeight={600}>
                                {pengelola.nama || '-'}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                {pengelola.email || '-'}
                                {!pengelola.is_aktif ? ' (Akun nonaktif)' : ''}
                              </Typography>
                            </Box>
                          ) : (
                            <Chip size="small" label="Belum tertaut" variant="outlined" />
                          )}
                        </TableCell>
                        <TableCell>{unit.penanggung_jawab || '-'}</TableCell>
                        <TableCell align="right">
                          <Typography variant="subtitle2" fontWeight={700} color="primary.main">
                            {formatRupiah(unit.saldo_mengendap)}
                          </Typography>
                        </TableCell>
                        <TableCell align="center">
                          <Chip size="small" label={status.label} color={status.color} />
                        </TableCell>
                        <TableCell align="center">
                          <Stack direction="row" spacing={0.5} justifyContent="center">
                            <Tooltip title="Lihat Katalog Menu Unit">
                              <IconButton
                                size="small"
                                color="info"
                                aria-label="lihat menu unit"
                                onClick={() => setUnitLihatMenu(unit)}
                              >
                                <IconToolsKitchen2 size={18} />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Edit Unit & Tautan Akun">
                              <IconButton
                                size="small"
                                color="primary"
                                aria-label="edit unit kantin"
                                onClick={() => {
                                  setErrorDialog('');
                                  setDialogForm({ buka: true, mode: 'ubah', awal: unit });
                                }}
                              >
                                <IconEdit size={18} />
                              </IconButton>
                            </Tooltip>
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

      <UnitKantinFormDialog
        buka={dialogForm.buka}
        mode={dialogForm.mode}
        awal={dialogForm.awal}
        opsiAdmin={opsiAdmin}
        sibuk={simpanMutation.isPending}
        errorServer={errorDialog}
        onSimpan={(payload) => simpanMutation.mutate(payload)}
        onTutup={() => setDialogForm({ buka: false, mode: 'buat', awal: null })}
      />

      <MenuUnitDialog
        buka={Boolean(unitLihatMenu)}
        kantin={unitLihatMenu}
        onTutup={() => setUnitLihatMenu(null)}
      />
    </PageContainer>
  );
};

export default UnitKantinPage;
