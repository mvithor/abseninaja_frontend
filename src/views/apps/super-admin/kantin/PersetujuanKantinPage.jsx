import { useState } from 'react';
import { useSelector } from 'react-redux';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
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
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import Alerts from 'src/components/alerts/Alerts';
import PageContainer from 'src/components/container/PageContainer';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import ParentCard from 'src/components/shared/ParentCard';
import {
  ambilPencairanSuperAdmin,
  ambilPengembalianSuperAdmin,
  putuskanPencairanSuperAdmin,
  putuskanPengembalianSuperAdmin,
} from 'src/apps/super-admin/kantin/api';
import {
  formatRupiah,
  formatWaktu,
  metaStatusPencairan,
  metaStatusPengembalian,
  pesanGalatKantin,
} from 'src/apps/admin-kantin/kantin';

const PersetujuanKantinPage = () => {
  const userId = useSelector((state) => state.user.userId);
  const queryClient = useQueryClient();

  const [tab, setTab] = useState(0);
  const [statusPencairan, setStatusPencairan] = useState('MENUNGGU_SUPER_ADMIN');
  const [statusRefund, setStatusRefund] = useState('MENUNGGU_SUPER_ADMIN');
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [dialogTolak, setDialogTolak] = useState(null);
  const [alasanTolak, setAlasanTolak] = useState('');

  const pencairanQuery = useQuery({
    queryKey: ['sa-kantin-pencairan', userId, statusPencairan],
    queryFn: () => ambilPencairanSuperAdmin({ page: 1, limit: 50, ...(statusPencairan ? { status: statusPencairan } : {}) }),
  });

  const refundQuery = useQuery({
    queryKey: ['sa-kantin-refund', userId, statusRefund],
    queryFn: () => ambilPengembalianSuperAdmin({ page: 1, limit: 50, ...(statusRefund ? { status: statusRefund } : {}) }),
  });

  const segarkan = () => {
    queryClient.invalidateQueries({ queryKey: ['sa-kantin-pencairan', userId] });
    queryClient.invalidateQueries({ queryKey: ['sa-kantin-refund', userId] });
  };

  const keputusanPencairanMutation = useMutation({
    mutationFn: putuskanPencairanSuperAdmin,
    onSuccess: (res) => {
      segarkan();
      setDialogTolak(null);
      setAlasanTolak('');
      setErrorMsg('');
      setSuccessMsg(res?.msg || 'Keputusan pencairan kantin berhasil disimpan.');
    },
    onError: (err) => setErrorMsg(pesanGalatKantin(err, 'Gagal memproses keputusan pencairan.')),
  });

  const keputusanRefundMutation = useMutation({
    mutationFn: putuskanPengembalianSuperAdmin,
    onSuccess: (res) => {
      segarkan();
      setDialogTolak(null);
      setAlasanTolak('');
      setErrorMsg('');
      setSuccessMsg(res?.msg || 'Keputusan pengembalian saldo murid berhasil disimpan.');
    },
    onError: (err) => setErrorMsg(pesanGalatKantin(err, 'Gagal memproses keputusan pengembalian saldo.')),
  });

  const sibuk = keputusanPencairanMutation.isPending || keputusanRefundMutation.isPending;
  const daftarPencairan = pencairanQuery.data?.items || [];
  const daftarRefund = refundQuery.data?.items || [];

  return (
    <PageContainer title="Persetujuan Kantin EduPay" description="Persetujuan Super Admin untuk pencairan > Rp5 juta/hari dan pengembalian saldo murid beda nama rekening">
      <Stack spacing={3}>
        <Alerts error={errorMsg} success={successMsg} />

        <ParentCard title="Antrean Persetujuan Keuangan Kantin (EduPay)">
          <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}>
            <Tab label="Pencairan Kantin (> Rp5 Juta/Hari)" />
            <Tab label="Pengembalian Saldo Murid" />
          </Tabs>

          {tab === 0 && (
            <Stack spacing={2}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                <Typography variant="body2" color="text.secondary">
                  Penarikan pedagang melebihi Rp5.000.000/hari memerlukan persetujuan Super Admin sebelum dikirim ke Payment Gateway.
                </Typography>
                <CustomSelect size="small" displayEmpty value={statusPencairan} onChange={(e) => setStatusPencairan(e.target.value)} sx={{ minWidth: 210 }}>
                  <MenuItem value="MENUNGGU_SUPER_ADMIN">Menunggu Super Admin</MenuItem>
                  <MenuItem value="DIPROSES">Sedang Diproses Bank/PG</MenuItem>
                  <MenuItem value="">Semua Status</MenuItem>
                  <MenuItem value="SELESAI">Selesai</MenuItem>
                  <MenuItem value="DIBATALKAN">Dibatalkan</MenuItem>
                </CustomSelect>
              </Box>

              <Paper variant="outlined">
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
                              <TableCell align="center"><Chip size="small" label={st.label} color={st.color} /></TableCell>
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
                                      onClick={() => { setDialogTolak({ jenis: 'pencairan', id: item.id }); setAlasanTolak(''); }}
                                    >
                                      Tolak
                                    </Button>
                                  </Stack>
                                ) : (
                                  <Typography variant="caption" color="text.secondary">{item.referensi_eksternal || item.alasan_tolak || 'Final'}</Typography>
                                )}
                              </TableCell>
                            </TableRow>
                          );
                        })
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Paper>
            </Stack>
          )}

          {tab === 1 && (
            <Stack spacing={2}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                <Typography variant="body2" color="text.secondary">
                  Seluruh pengajuan pengembalian saldo murid lulus/pindah diverifikasi Super Admin sebelum transfer keluar dikirim ke Payment Gateway.
                </Typography>
                <CustomSelect size="small" displayEmpty value={statusRefund} onChange={(e) => setStatusRefund(e.target.value)} sx={{ minWidth: 210 }}>
                  <MenuItem value="MENUNGGU_SUPER_ADMIN">Menunggu Super Admin</MenuItem>
                  <MenuItem value="DIPROSES">Sedang Diproses Bank/PG</MenuItem>
                  <MenuItem value="">Semua Status</MenuItem>
                  <MenuItem value="SELESAI">Selesai</MenuItem>
                  <MenuItem value="DITOLAK">Ditolak</MenuItem>
                  <MenuItem value="GAGAL">Gagal Transfer</MenuItem>
                </CustomSelect>
              </Box>

              <Paper variant="outlined">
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
                                <Typography variant="caption" color="text.secondary">{item.siswa?.nama || '-'} ({item.siswa?.status})</Typography>
                              </TableCell>
                              <TableCell>
                                <Typography variant="body2">Akun Wali: <b>{item.nama_pemohon_snapshot}</b></Typography>
                                <Typography variant="body2">Rekening ({item.nama_bank} {item.nomor_rekening}): <b>{item.nama_pemilik_rekening}</b></Typography>
                              </TableCell>
                              <TableCell align="right">
                                <Typography variant="body2" fontWeight={700}>{formatRupiah(item.nominal)}</Typography>
                                <Typography variant="caption" color="text.secondary">Bersih {formatRupiah(item.nominal_diterima)}</Typography>
                              </TableCell>
                              <TableCell align="center"><Chip size="small" label={st.label} color={st.color} /></TableCell>
                              <TableCell align="center">
                                {item.status === 'MENUNGGU_SUPER_ADMIN' ? (
                                  <Stack direction="row" spacing={1} justifyContent="center">
                                    <Button
                                      size="small"
                                      variant="contained"
                                      color="success"
                                      disabled={sibuk}
                                      onClick={() => keputusanRefundMutation.mutate({ id: item.id, payload: { keputusan: 'SETUJUI' } })}
                                    >
                                      Setujui & Cairkan
                                    </Button>
                                    <Button
                                      size="small"
                                      variant="outlined"
                                      color="error"
                                      disabled={sibuk}
                                      onClick={() => { setDialogTolak({ jenis: 'refund', id: item.id }); setAlasanTolak(''); }}
                                    >
                                      Tolak
                                    </Button>
                                  </Stack>
                                ) : (
                                  <Typography variant="caption" color="text.secondary">{item.referensi_eksternal || item.alasan_tolak || 'Final'}</Typography>
                                )}
                              </TableCell>
                            </TableRow>
                          );
                        })
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Paper>
            </Stack>
          )}
        </ParentCard>
      </Stack>

      <Dialog open={Boolean(dialogTolak)} onClose={() => !sibuk && setDialogTolak(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Tolak Pengajuan</DialogTitle>
        <DialogContent>
          <TextField
            label="Alasan Penolakan"
            value={alasanTolak}
            onChange={(e) => setAlasanTolak(e.target.value)}
            multiline
            minRows={3}
            fullWidth
            sx={{ mt: 1 }}
            placeholder="Minimal 5 karakter"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogTolak(null)} disabled={sibuk}>Batal</Button>
          <Button
            variant="contained"
            color="error"
            disabled={sibuk || alasanTolak.trim().length < 5}
            onClick={() => {
              const payload = { keputusan: 'TOLAK', alasan_tolak: alasanTolak.trim() };
              if (dialogTolak.jenis === 'pencairan') {
                keputusanPencairanMutation.mutate({ id: dialogTolak.id, payload });
              } else {
                keputusanRefundMutation.mutate({ id: dialogTolak.id, payload });
              }
            }}
          >
            Konfirmasi Tolak
          </Button>
        </DialogActions>
      </Dialog>
    </PageContainer>
  );
};

export default PersetujuanKantinPage;
