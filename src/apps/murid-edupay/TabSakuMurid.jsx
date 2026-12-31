import { useState } from 'react';
import PropTypes from 'prop-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
  LinearProgress,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import Grid from '@mui/material/Grid';
import {
  IconArrowDownLeft,
  IconArrowUpRight,
  IconEdit,
  IconLock,
  IconPigMoney,
  IconPlus,
  IconTrash,
} from '@tabler/icons-react';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomOutlinedInput from 'src/components/forms/theme-elements/CustomOutlinedInput';
import {
  BATAS_KANTIN,
  buatKunciIdempotensi,
  formatRupiah,
  formatWaktu,
  pesanGalatKantin,
} from 'src/apps/admin-kantin/kantin';
import useMutasiUang from 'src/apps/admin-kantin/useMutasiUang';
import { useKunciHasilTidakPasti } from 'src/utils/hasilTidakPasti';
import {
  KATEGORI_SAKU_OPSI,
  MAKS_SAKU_AKTIF_PER_DOMPET,
  PRESET_NOMINAL_SAKU,
  bangunPayloadSimpanSaku,
  labelJenisMutasiSaku,
  labelKategoriSaku,
  sasaranPindahDanaSaku,
  validasiPindahDanaSaku,
  validasiSimpanSaku,
  validasiTutupSaku,
} from './aturanEdupayMurid';
import {
  ambilDaftarSakuMurid,
  ambilMutasiSakuMurid,
  buatSakuMurid,
  pindahDanaSakuMurid,
  tutupSakuMurid,
  ubahSakuMurid,
} from './apiEdupayMurid';

const KUNCI_SAKU_MURID = Object.freeze({
  daftar: 'edupay-murid-saku-daftar',
  mutasi: 'edupay-murid-saku-mutasi',
});

const TabSakuMurid = ({ sesi, murid, dompet, timeZone, onSegarkanDompet, onSesiHabis401 }) => {
  const queryClient = useQueryClient();
  const [pesanSukses, setPesanSukses] = useState('');

  // Dialog Buat / Ubah Saku
  const [dialogForm, setDialogForm] = useState(null); // null | { mode: 'buat' | 'ubah', saku?: object }
  const [namaSaku, setNamaSaku] = useState('');
  const [kategoriSaku, setKategoriSaku] = useState('TABUNGAN');
  const [targetNominal, setTargetNominal] = useState('');
  const [galatForm, setGalatForm] = useState('');

  // Dialog Pindah Dana (ISI_SAKU / TARIK_SAKU)
  const [dialogPindah, setDialogPindah] = useState(null); // null | { saku, arah }
  const [nominalPindah, setNominalPindah] = useState('');
  const [pinPindah, setPinPindah] = useState('');
  const [catatanPindah, setCatatanPindah] = useState('');
  const [galatPindah, setGalatPindah] = useState('');

  // Dialog Tutup Saku
  const [dialogTutup, setDialogTutup] = useState(null); // null | saku
  const [pinTutup, setPinTutup] = useState('');
  const [catatanTutup, setCatatanTutup] = useState('');
  const [galatTutup, setGalatTutup] = useState('');

  const sakuQuery = useQuery({
    queryKey: [KUNCI_SAKU_MURID.daftar, sesi?.email],
    queryFn: ambilDaftarSakuMurid,
    enabled: Boolean(sesi?.accessToken),
    retry: false,
  });

  const mutasiQuery = useQuery({
    queryKey: [KUNCI_SAKU_MURID.mutasi, sesi?.email],
    queryFn: () => ambilMutasiSakuMurid({ page: 1, limit: 20 }),
    enabled: Boolean(sesi?.accessToken),
    retry: false,
  });

  const segarkanSemua = () => {
    queryClient.invalidateQueries({ queryKey: [KUNCI_SAKU_MURID.daftar] });
    queryClient.invalidateQueries({ queryKey: [KUNCI_SAKU_MURID.mutasi] });
    onSegarkanDompet?.();
  };

  const tanganiGalat401 = (err) => {
    if (err?.response?.status === 401) {
      onSesiHabis401?.();
      return true;
    }
    return false;
  };

  const dataSaku = sakuQuery.data;
  const daftarSaku = dataSaku?.items || [];
  const saldoUtama = Number(dataSaku?.saldo_utama ?? dompet?.saldo ?? 0);
  const totalSaldoSaku = Number(dataSaku?.total_saldo_saku ?? 0);
  const totalKeseluruhan = Number(dataSaku?.total_saldo_keseluruhan ?? saldoUtama + totalSaldoSaku);
  const maksSaku = Number(dataSaku?.maks_saku_aktif ?? MAKS_SAKU_AKTIF_PER_DOMPET);
  const dompetNonaktif = dompet?.is_aktif === false;

  const sasaranPindah = dialogPindah?.saku
    ? sasaranPindahDanaSaku({
        siswaId: murid?.id || sesi?.email || '',
        sakuId: dialogPindah.saku.id,
        arah: dialogPindah.arah,
        nominal: Number(String(nominalPindah || '').replace(/\D/g, '') || 0),
      })
    : null;
  const kunciPindah = useKunciHasilTidakPasti(sasaranPindah);

  const simpanSakuMutation = useMutation({
    mutationFn: ({ mode, sakuId, payload }) =>
      mode === 'ubah' ? ubahSakuMurid({ sakuId, payload }) : buatSakuMurid(payload),
    onSuccess: (res) => {
      setGalatForm('');
      setDialogForm(null);
      setPesanSukses(res?.msg || 'Saku berhasil disimpan.');
      segarkanSemua();
    },
    onError: (err) => {
      if (tanganiGalat401(err)) return;
      setGalatForm(pesanGalatKantin(err, 'Gagal menyimpan data saku.'));
    },
  });

  const pindahDanaMutation = useMutasiUang({
    jenis: 'pindahSaku',
    kirim: ({ sakuId, payload }) => pindahDanaSakuMurid({ sakuId, payload }),
    sasaranDari: ({ sakuId, payload }) =>
      sasaranPindahDanaSaku({
        siswaId: murid?.id || sesi?.email || '',
        sakuId,
        arah: payload.arah,
        nominal: payload.nominal,
      }),
    onBerhasil: (res, { sudahTercatat }) => {
      setGalatPindah('');
      setPinPindah('');
      setDialogPindah(null);
      setPesanSukses(
        sudahTercatat
          ? 'Perpindahan dana saku identik sudah tercatat sebelumnya.'
          : res?.msg || 'Perpindahan dana saku berhasil diproses.',
      );
      segarkanSemua();
    },
    onGagal: (err, { belumPasti, pesan }) => {
      if (tanganiGalat401(err)) return;
      if (belumPasti) {
        segarkanSemua();
        setGalatPindah(pesan);
        return;
      }
      const status = err?.response?.status;
      const kode = err?.response?.data?.kode;
      if (status === 423 || kode === 'PIN_SALAH' || kode === 'PIN_TERKUNCI') {
        setPinPindah('');
        segarkanSemua();
      }
      setGalatPindah(pesanGalatKantin(err, 'Gagal memindahkan dana saku.'));
    },
  });

  const tutupSakuMutation = useMutation({
    mutationFn: ({ sakuId, payload }) => tutupSakuMurid({ sakuId, payload }),
    onSuccess: (res) => {
      setGalatTutup('');
      setPinTutup('');
      setDialogTutup(null);
      setPesanSukses(res?.msg || 'Saku ditutup dan sisa saldo dikembalikan ke Saku Utama.');
      segarkanSemua();
    },
    onError: (err) => {
      if (tanganiGalat401(err)) return;
      const status = err?.response?.status;
      const kode = err?.response?.data?.kode;
      if (status === 423 || kode === 'PIN_SALAH' || kode === 'PIN_TERKUNCI') {
        setPinTutup('');
        segarkanSemua();
      }
      setGalatTutup(pesanGalatKantin(err, 'Gagal menutup saku.'));
    },
  });

  const bukaBuatSaku = () => {
    setNamaSaku('');
    setKategoriSaku('TABUNGAN');
    setTargetNominal('');
    setGalatForm('');
    setDialogForm({ mode: 'buat' });
  };

  const bukaUbahSaku = (saku) => {
    setNamaSaku(saku.nama_saku || '');
    setKategoriSaku(saku.kategori || 'TABUNGAN');
    setTargetNominal(saku.target_nominal ? String(saku.target_nominal) : '');
    setGalatForm('');
    setDialogForm({ mode: 'ubah', saku });
  };

  const bukaPindahDana = (saku, arah) => {
    setNominalPindah('');
    setPinPindah('');
    setCatatanPindah('');
    setGalatPindah('');
    setDialogPindah({ saku, arah });
  };

  const bukaTutupSaku = (saku) => {
    setPinTutup('');
    setCatatanTutup('');
    setGalatTutup('');
    setDialogTutup(saku);
  };

  const handleSubmitFormSaku = (e) => {
    e.preventDefault();
    const galat = validasiSimpanSaku({
      namaSaku,
      kategori: kategoriSaku,
      targetNominal,
      daftarSakuAktif: daftarSaku,
      sakuIdDiedit: dialogForm?.mode === 'ubah' ? dialogForm.saku?.id : null,
      peran: 'siswa',
      dompet,
    });
    if (galat) {
      setGalatForm(galat);
      return;
    }
    setGalatForm('');
    simpanSakuMutation.mutate({
      mode: dialogForm.mode,
      sakuId: dialogForm.saku?.id,
      payload: bangunPayloadSimpanSaku({
        namaSaku,
        kategori: kategoriSaku,
        targetNominal,
        peran: 'siswa',
      }),
    });
  };

  const handleSubmitPindah = (e) => {
    e.preventDefault();
    if (!dialogPindah?.saku) return;
    const teksNominal = String(nominalPindah || '').replace(/\D/g, '');
    const galat = validasiPindahDanaSaku({
      arah: dialogPindah.arah,
      nominal: teksNominal,
      saku: dialogPindah.saku,
      saldoUtama,
      pin: pinPindah,
      dompet,
      peran: 'siswa',
      catatan: catatanPindah,
      kirimUlang: kunciPindah.terkunci,
    });
    if (galat) {
      setGalatPindah(galat);
      return;
    }
    setGalatPindah('');
    const catatanBersih = String(catatanPindah || '').trim();
    pindahDanaMutation.ajukan({
      sakuId: dialogPindah.saku.id,
      payload: {
        arah: dialogPindah.arah,
        nominal: Math.trunc(Number(teksNominal)),
        ...(dialogPindah.arah === 'TARIK_SAKU' ? { pin: pinPindah } : {}),
        idempotency_key: buatKunciIdempotensi('saku'),
        ...(catatanBersih ? { catatan: catatanBersih } : {}),
      },
    });
  };

  const handleSubmitTutup = (e) => {
    e.preventDefault();
    if (!dialogTutup) return;
    const galat = validasiTutupSaku({
      saku: dialogTutup,
      pin: pinTutup,
      dompet,
      peran: 'siswa',
      catatan: catatanTutup,
    });
    if (galat) {
      setGalatTutup(galat);
      return;
    }
    setGalatTutup('');
    const catatanBersih = String(catatanTutup || '').trim();
    tutupSakuMutation.mutate({
      sakuId: dialogTutup.id,
      payload: {
        ...(Number(dialogTutup.saldo || 0) > 0 ? { pin: pinTutup } : {}),
        idempotency_key: buatKunciIdempotensi('tutup-saku'),
        ...(catatanBersih ? { catatan: catatanBersih } : {}),
      },
    });
  };

  return (
    <Stack spacing={2.5}>
      <section className="ktn-kartu">
        <div className="ktn-kartu-judul">
          <div>
            <h2>Saku Penyisihan (Pockets)</h2>
            <p>
              Pisahkan dana untuk tabungan, koperasi, atau kegiatan sekolah agar tidak terpotong saat jajan di kantin.
              Semua saku bersifat closed-loop internal sekolah.
            </p>
          </div>
          <Button
            variant="contained"
            startIcon={<IconPlus size={17} />}
            disabled={dompetNonaktif || daftarSaku.length >= maksSaku || sakuQuery.isLoading}
            onClick={bukaBuatSaku}
          >
            Buat Saku Baru ({daftarSaku.length}/{maksSaku})
          </Button>
        </div>

        {pesanSukses && (
          <Alert severity="success" onClose={() => setPesanSukses('')} sx={{ mb: 2 }}>
            {pesanSukses}
          </Alert>
        )}

        <Grid container spacing={1.5} sx={{ mb: 2.5 }}>
          <Grid size={{ xs: 12, sm: 4 }}>
            <Paper variant="outlined" sx={{ p: 1.75 }}>
              <Typography variant="caption" color="text.secondary">
                Saku Utama (Jajan Kantin)
              </Typography>
              <Typography variant="h6" fontWeight={700} color="primary.main">
                {formatRupiah(saldoUtama)}
              </Typography>
            </Paper>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <Paper variant="outlined" sx={{ p: 1.75 }}>
              <Typography variant="caption" color="text.secondary">
                Total di Saku ({daftarSaku.length} aktif)
              </Typography>
              <Typography variant="h6" fontWeight={700} color="success.main">
                {formatRupiah(totalSaldoSaku)}
              </Typography>
            </Paper>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <Paper variant="outlined" sx={{ p: 1.75 }}>
              <Typography variant="caption" color="text.secondary">
                Total Dana Keseluruhan
              </Typography>
              <Typography variant="h6" fontWeight={700}>
                {formatRupiah(totalKeseluruhan)}
              </Typography>
            </Paper>
          </Grid>
        </Grid>

        {sakuQuery.isLoading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 5 }}>
            <CircularProgress />
          </Box>
        ) : sakuQuery.isError ? (
          <Alert
            severity="error"
            action={(
              <Button color="inherit" size="small" onClick={() => sakuQuery.refetch()}>
                Coba lagi
              </Button>
            )}
          >
            {pesanGalatKantin(sakuQuery.error, 'Gagal memuat daftar saku.')}
          </Alert>
        ) : daftarSaku.length === 0 ? (
          <Paper variant="outlined" sx={{ p: 3, textAlign: 'center' }}>
            <IconPigMoney size={36} stroke={1.5} />
            <Typography variant="subtitle1" fontWeight={700} sx={{ mt: 1 }}>
              Belum ada saku penyisihan
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Buat saku untuk menyisihkan dana tabungan, koperasi, atau kegiatan sekolah tanpa mengganggu jatah makan siang.
            </Typography>
            <Button
              variant="outlined"
              startIcon={<IconPlus size={16} />}
              disabled={dompetNonaktif}
              onClick={bukaBuatSaku}
            >
              Buat Saku Pertama
            </Button>
          </Paper>
        ) : (
          <Grid container spacing={2}>
            {daftarSaku.map((saku) => {
              const terkunci = Boolean(saku.dikunci_wali);
              return (
                <Grid key={saku.id} size={{ xs: 12, sm: 6 }}>
                  <Paper variant="outlined" sx={{ p: 2, height: '100%', display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap>
                      <Chip size="small" label={labelKategoriSaku(saku.kategori)} variant="outlined" />
                      {terkunci && (
                        <Chip
                          size="small"
                          color="warning"
                          icon={<IconLock size={14} />}
                          label="Dikunci Wali Utama"
                        />
                      )}
                    </Stack>

                    <Box>
                      <Typography variant="subtitle1" fontWeight={700}>
                        {saku.nama_saku}
                      </Typography>
                      <Typography variant="h5" fontWeight={700} color="primary.main">
                        {formatRupiah(saku.saldo)}
                      </Typography>
                    </Box>

                    {saku.target_nominal ? (
                      <Box>
                        <Stack direction="row" justifyContent="space-between" alignItems="center">
                          <Typography variant="caption" color="text.secondary">
                            Target: {formatRupiah(saku.target_nominal)}
                          </Typography>
                          <Typography variant="caption" fontWeight={700}>
                            {saku.progres_persen ?? 0}%
                          </Typography>
                        </Stack>
                        <LinearProgress variant="determinate" value={saku.progres_persen ?? 0} sx={{ mt: 0.5, height: 6 }} />
                      </Box>
                    ) : (
                      <Typography variant="caption" color="text.secondary">
                        Tanpa target nominal
                      </Typography>
                    )}

                    {terkunci && (
                      <Typography variant="caption" color="warning.main">
                        Dana tetap dapat ditambah, namun penarikan dan penutupan hanya melalui wali utama.
                      </Typography>
                    )}

                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: 'auto', pt: 1 }}>
                      <Button
                        size="small"
                        variant="contained"
                        startIcon={<IconArrowDownLeft size={15} />}
                        disabled={dompetNonaktif}
                        onClick={() => bukaPindahDana(saku, 'ISI_SAKU')}
                      >
                        Isi Saku
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<IconArrowUpRight size={15} />}
                        disabled={dompetNonaktif || terkunci || Number(saku.saldo) <= 0}
                        onClick={() => bukaPindahDana(saku, 'TARIK_SAKU')}
                      >
                        Tarik ke Utama
                      </Button>
                      <Button
                        size="small"
                        color="inherit"
                        startIcon={<IconEdit size={15} />}
                        disabled={dompetNonaktif || terkunci}
                        onClick={() => bukaUbahSaku(saku)}
                      >
                        Ubah
                      </Button>
                      <Button
                        size="small"
                        color="error"
                        startIcon={<IconTrash size={15} />}
                        disabled={dompetNonaktif || terkunci}
                        onClick={() => bukaTutupSaku(saku)}
                      >
                        Tutup
                      </Button>
                    </Stack>
                  </Paper>
                </Grid>
              );
            })}
          </Grid>
        )}
      </section>

      {/* Riwayat Perpindahan Saku */}
      <section className="ktn-kartu">
        <div className="ktn-kartu-judul">
          <div>
            <h2>Riwayat Perpindahan Saku</h2>
            <p>Catatan perpindahan dana antara Saku Utama dan saku penyisihan.</p>
          </div>
        </div>
        {mutasiQuery.isLoading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress size={24} />
          </Box>
        ) : mutasiQuery.isError ? (
          <Alert
            severity="error"
            action={(
              <Button color="inherit" size="small" onClick={() => mutasiQuery.refetch()}>
                Coba lagi
              </Button>
            )}
          >
            {pesanGalatKantin(mutasiQuery.error, 'Gagal memuat riwayat perpindahan saku.')}
          </Alert>
        ) : (mutasiQuery.data?.items || []).length === 0 ? (
          <Typography variant="body2" color="text.secondary" align="center" sx={{ py: 3 }}>
            Belum ada riwayat perpindahan dana saku.
          </Typography>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Waktu</TableCell>
                  <TableCell>Aktivitas</TableCell>
                  <TableCell>Saku</TableCell>
                  <TableCell align="right">Nominal</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(mutasiQuery.data?.items || []).map((row) => (
                  <TableRow key={row.id} hover>
                    <TableCell>{formatWaktu(row.dibuat_pada, timeZone)}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={labelJenisMutasiSaku(row.jenis_mutasi)}
                        color={row.jenis_mutasi === 'ISI_SAKU' ? 'primary' : 'default'}
                        variant="outlined"
                      />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600}>
                        {row.nama_saku || `Saku #${row.saku_id}`}
                      </Typography>
                      {row.catatan && (
                        <Typography variant="caption" color="text.secondary">
                          {row.catatan}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell align="right">
                      <Typography variant="body2" fontWeight={700}>
                        {formatRupiah(row.nominal)}
                      </Typography>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </section>

      {/* Dialog Buat / Ubah Saku */}
      <Dialog
        open={Boolean(dialogForm)}
        onClose={() => !simpanSakuMutation.isPending && setDialogForm(null)}
        maxWidth="xs"
        fullWidth
      >
        <Box component="form" onSubmit={handleSubmitFormSaku} noValidate>
          <DialogTitle>{dialogForm?.mode === 'ubah' ? 'Ubah Data Saku' : 'Buat Saku Baru'}</DialogTitle>
          <DialogContent dividers>
            {galatForm && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {galatForm}
              </Alert>
            )}
            <CustomFormLabel htmlFor="murid-nama-saku" sx={{ mt: 0 }}>
              Nama Saku
            </CustomFormLabel>
            <CustomOutlinedInput
              id="murid-nama-saku"
              value={namaSaku}
              onChange={(e) => setNamaSaku(e.target.value)}
              inputProps={{ maxLength: 60 }}
              placeholder="Contoh: Tabungan Study Tour"
              fullWidth
              required
            />

            <CustomFormLabel sx={{ mt: 2 }}>Kategori Saku</CustomFormLabel>
            <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mt: 0.75 }}>
              {KATEGORI_SAKU_OPSI.map((kat) => (
                <Chip
                  key={kat.kode}
                  label={kat.label}
                  clickable
                  color={kategoriSaku === kat.kode ? 'primary' : 'default'}
                  variant={kategoriSaku === kat.kode ? 'filled' : 'outlined'}
                  onClick={() => setKategoriSaku(kat.kode)}
                />
              ))}
            </Stack>

            <CustomFormLabel htmlFor="murid-target-saku">Target Nominal (Opsional, Rp)</CustomFormLabel>
            <CustomOutlinedInput
              id="murid-target-saku"
              value={targetNominal}
              onChange={(e) => setTargetNominal(e.target.value.replace(/\D/g, ''))}
              inputProps={{ inputMode: 'numeric' }}
              placeholder="Kosongkan jika tanpa target"
              fullWidth
            />
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button color="inherit" disabled={simpanSakuMutation.isPending} onClick={() => setDialogForm(null)}>
              Batal
            </Button>
            <Button type="submit" variant="contained" disabled={simpanSakuMutation.isPending}>
              {simpanSakuMutation.isPending ? 'Menyimpan...' : 'Simpan Saku'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Dialog Pindah Dana */}
      <Dialog
        open={Boolean(dialogPindah)}
        onClose={() => !pindahDanaMutation.isPending && setDialogPindah(null)}
        maxWidth="xs"
        fullWidth
      >
        <Box component="form" onSubmit={handleSubmitPindah} noValidate>
          <DialogTitle>
            {dialogPindah?.arah === 'TARIK_SAKU'
              ? `Tarik dari ${dialogPindah?.saku?.nama_saku || 'Saku'}`
              : `Isi ke ${dialogPindah?.saku?.nama_saku || 'Saku'}`}
          </DialogTitle>
          <DialogContent dividers>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
              {dialogPindah?.arah === 'TARIK_SAKU'
                ? `Saldo tersedia di saku: ${formatRupiah(dialogPindah?.saku?.saldo ?? 0)}`
                : `Saldo tersedia di Saku Utama: ${formatRupiah(saldoUtama)}`}
            </Typography>
            {kunciPindah.entri && (
              <Alert severity="warning" sx={{ mb: 1.5 }}>
                {kunciPindah.entri.pesan}
              </Alert>
            )}
            {galatPindah && (
              <Alert severity="error" sx={{ mb: 1.5 }}>
                {galatPindah}
              </Alert>
            )}

            <CustomFormLabel htmlFor="murid-pindah-nominal" sx={{ mt: 0 }}>
              Nominal (Rp)
            </CustomFormLabel>
            <CustomOutlinedInput
              id="murid-pindah-nominal"
              value={nominalPindah}
              onChange={(e) => setNominalPindah(e.target.value.replace(/\D/g, ''))}
              inputProps={{ inputMode: 'numeric' }}
              placeholder="Contoh: 10000"
              fullWidth
              required
            />
            <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mt: 1 }}>
              {PRESET_NOMINAL_SAKU.map((n) => (
                <Chip
                  key={n}
                  size="small"
                  label={formatRupiah(n)}
                  clickable
                  variant="outlined"
                  onClick={() => setNominalPindah(String(n))}
                />
              ))}
            </Stack>

            <CustomFormLabel htmlFor="murid-pindah-catatan">Catatan (Opsional)</CustomFormLabel>
            <CustomOutlinedInput
              id="murid-pindah-catatan"
              size="small"
              value={catatanPindah}
              onChange={(e) => setCatatanPindah(e.target.value)}
              inputProps={{ maxLength: BATAS_KANTIN.CATATAN_MAX }}
              placeholder="Misal: Sisihkan uang saku"
              fullWidth
            />

            {dialogPindah?.arah === 'TARIK_SAKU' && (
              <>
                <CustomFormLabel htmlFor="murid-pindah-pin">PIN Transaksi 6 Digit (Wajib untuk Penarikan)</CustomFormLabel>
                <CustomOutlinedInput
                  id="murid-pindah-pin"
                  type="password"
                  autoComplete="off"
                  value={pinPindah}
                  onChange={(e) => setPinPindah(e.target.value.replace(/\D/g, '').slice(0, BATAS_KANTIN.PIN_PANJANG))}
                  inputProps={{ inputMode: 'numeric', maxLength: BATAS_KANTIN.PIN_PANJANG }}
                  placeholder="••••••"
                  fullWidth
                  required
                />
              </>
            )}
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button color="inherit" disabled={pindahDanaMutation.isPending} onClick={() => setDialogPindah(null)}>
              Batal
            </Button>
            <Button type="submit" variant="contained" disabled={pindahDanaMutation.isPending}>
              {pindahDanaMutation.isPending ? 'Memproses...' : 'Konfirmasi Pindah Dana'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Dialog Tutup Saku */}
      <Dialog
        open={Boolean(dialogTutup)}
        onClose={() => !tutupSakuMutation.isPending && setDialogTutup(null)}
        maxWidth="xs"
        fullWidth
      >
        <Box component="form" onSubmit={handleSubmitTutup} noValidate>
          <DialogTitle>Tutup Saku &quot;{dialogTutup?.nama_saku}&quot;</DialogTitle>
          <DialogContent dividers>
            {galatTutup && (
              <Alert severity="error" sx={{ mb: 1.5 }}>
                {galatTutup}
              </Alert>
            )}
            <Typography variant="body2" sx={{ mb: 1.5 }}>
              {Number(dialogTutup?.saldo || 0) > 0
                ? `Seluruh sisa saldo sebesar ${formatRupiah(dialogTutup.saldo)} akan dikembalikan otomatis ke Saku Utama.`
                : 'Saku bersaldo Rp 0 ini akan ditutup dan tidak lagi muncul pada daftar saku aktif.'}
            </Typography>
            <CustomFormLabel htmlFor="murid-tutup-catatan" sx={{ mt: 0 }}>
              Catatan Penutupan (Opsional)
            </CustomFormLabel>
            <CustomOutlinedInput
              id="murid-tutup-catatan"
              size="small"
              value={catatanTutup}
              onChange={(e) => setCatatanTutup(e.target.value)}
              inputProps={{ maxLength: BATAS_KANTIN.CATATAN_MAX }}
              placeholder="Misal: Target sudah tercapai"
              fullWidth
            />
            {Number(dialogTutup?.saldo || 0) > 0 && (
              <>
                <CustomFormLabel htmlFor="murid-tutup-pin">PIN Transaksi 6 Digit (Wajib)</CustomFormLabel>
                <CustomOutlinedInput
                  id="murid-tutup-pin"
                  type="password"
                  autoComplete="off"
                  value={pinTutup}
                  onChange={(e) => setPinTutup(e.target.value.replace(/\D/g, '').slice(0, BATAS_KANTIN.PIN_PANJANG))}
                  inputProps={{ inputMode: 'numeric', maxLength: BATAS_KANTIN.PIN_PANJANG }}
                  placeholder="••••••"
                  fullWidth
                  required
                />
              </>
            )}
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button color="inherit" disabled={tutupSakuMutation.isPending} onClick={() => setDialogTutup(null)}>
              Batal
            </Button>
            <Button type="submit" variant="contained" color="error" disabled={tutupSakuMutation.isPending}>
              {tutupSakuMutation.isPending ? 'Menutup...' : 'Tutup Saku'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
    </Stack>
  );
};

TabSakuMurid.propTypes = {
  sesi: PropTypes.object,
  murid: PropTypes.object,
  dompet: PropTypes.object,
  timeZone: PropTypes.string.isRequired,
  onSegarkanDompet: PropTypes.func,
  onSesiHabis401: PropTypes.func,
};

export default TabSakuMurid;
