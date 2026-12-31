import { useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery, useQueryClient } from '@tanstack/react-query';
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
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import Grid from '@mui/material/Grid';
import { IconCalendarEvent, IconCheck, IconWallet } from '@tabler/icons-react';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomOutlinedInput from 'src/components/forms/theme-elements/CustomOutlinedInput';
import { BATAS_KANTIN, buatKunciIdempotensi, formatRupiah, formatWaktu, pesanGalatKantin } from 'src/apps/admin-kantin/kantin';
import useMutasiUang from 'src/apps/admin-kantin/useMutasiUang';
import { useKunciHasilTidakPasti } from 'src/utils/hasilTidakPasti';
import {
  labelJenisKegiatan,
  sasaranBayarKegiatan,
  validasiBayarKegiatan,
} from './aturanEdupayMurid';
import { ambilDaftarKegiatanMurid, ambilDaftarSakuMurid, bayarKegiatanMurid } from './apiEdupayMurid';

const KUNCI_KEGIATAN_MURID = 'edupay-murid-kegiatan';

const TabKegiatanMurid = ({ sesiEmail, muridId, dompet, timeZone, onSesiHabis, onSegarkanDompet }) => {
  const queryClient = useQueryClient();
  const [sukses, setSukses] = useState('');
  const [kegiatanDipilih, setKegiatanDipilih] = useState(null);
  const [sumberSakuId, setSumberSakuId] = useState('');
  const [pin, setPin] = useState('');
  const [catatan, setCatatan] = useState('');
  const [galatDialog, setGalatDialog] = useState('');

  const kegiatanQuery = useQuery({
    queryKey: [KUNCI_KEGIATAN_MURID, sesiEmail],
    queryFn: ambilDaftarKegiatanMurid,
    retry: false,
  });

  const sakuQuery = useQuery({
    queryKey: ['edupay-murid-saku', sesiEmail],
    queryFn: ambilDaftarSakuMurid,
    retry: false,
  });

  const segarkanSemua = () => {
    queryClient.invalidateQueries({ queryKey: [KUNCI_KEGIATAN_MURID] });
    queryClient.invalidateQueries({ queryKey: ['edupay-murid-saku'] });
    onSegarkanDompet?.();
  };

  const sakuKegiatanList = (sakuQuery.data?.items || []).filter(
    (s) => String(s.kategori || '').toUpperCase() === 'KEGIATAN',
  );
  const sakuTerpilih = sakuKegiatanList.find((s) => String(s.id) === String(sumberSakuId)) || null;

  const sasaranAktif = kegiatanDipilih
    ? sasaranBayarKegiatan({
        siswaId: muridId || sesiEmail || '',
        kegiatanId: kegiatanDipilih.id,
        sumberSakuId: sakuTerpilih?.id || null,
      })
    : null;
  const kunciBayar = useKunciHasilTidakPasti(sasaranAktif);

  const bayarMutation = useMutasiUang({
    jenis: 'belanja',
    kirim: bayarKegiatanMurid,
    sasaranDari: ({ kegiatanId, payload }) =>
      sasaranBayarKegiatan({
        siswaId: muridId || sesiEmail || '',
        kegiatanId,
        sumberSakuId: payload?.sumber_saku_id || null,
      }),
    onBerhasil: (res, { sudahTercatat }) => {
      segarkanSemua();
      setKegiatanDipilih(null);
      setPin('');
      setCatatan('');
      setGalatDialog('');
      setSukses(
        sudahTercatat
          ? 'Pembayaran kegiatan identik sudah tercatat sebelumnya.'
          : res?.msg || 'Pembayaran kegiatan sekolah berhasil dicatat.',
      );
    },
    onGagal: (err, { belumPasti, pesan }) => {
      if (err?.response?.status === 401) {
        onSesiHabis?.();
        return;
      }
      if (belumPasti) {
        segarkanSemua();
        setGalatDialog(pesan);
        return;
      }
      if (err?.response?.status === 403 || err?.response?.status === 423) {
        setPin('');
        segarkanSemua();
      }
      setGalatDialog(pesanGalatKantin(err, 'Pembayaran kegiatan belum dapat diproses.'));
    },
  });

  const bukaDialogBayar = (keg) => {
    const sakuCukup = sakuKegiatanList.find((s) => Number(s.saldo || 0) >= Number(keg.nominal_tagihan || 0));
    setKegiatanDipilih(keg);
    setSumberSakuId(sakuCukup ? String(sakuCukup.id) : '');
    setPin('');
    setCatatan('');
    setGalatDialog('');
  };

  const handleBayar = (e) => {
    e.preventDefault();
    if (!kegiatanDipilih) return;
    const galat = validasiBayarKegiatan({
      kegiatan: kegiatanDipilih,
      dompet,
      sumberSaku: sakuTerpilih,
      peran: 'siswa',
      pin,
      catatan,
      kirimUlang: kunciBayar.terkunci,
    });
    if (galat) {
      setGalatDialog(galat);
      return;
    }
    setGalatDialog('');
    const catatanBersih = String(catatan || '').trim();
    bayarMutation.ajukan({
      kegiatanId: kegiatanDipilih.id,
      payload: {
        ...(sakuTerpilih ? { sumber_saku_id: sakuTerpilih.id } : {}),
        pin,
        idempotency_key: buatKunciIdempotensi('m-keg'),
        ...(catatanBersih ? { catatan: catatanBersih } : {}),
      },
    });
  };

  const items = kegiatanQuery.data?.items || [];

  return (
    <section className="ktn-kartu">
      <div className="ktn-kartu-judul">
        <div>
          <h2>Program & Tagihan Kegiatan Sekolah</h2>
          <p>Bayar iuran study tour, kas kelas resmi, atau kegiatan sekolah langsung dari Saku Kegiatan atau Saku Utama.</p>
        </div>
      </div>

      {sukses && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSukses('')}>
          {sukses}
        </Alert>
      )}

      {kegiatanQuery.isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 5 }}>
          <CircularProgress />
        </Box>
      ) : kegiatanQuery.isError ? (
        <Alert
          severity="error"
          action={(
            <Button color="inherit" size="small" onClick={() => kegiatanQuery.refetch()}>
              Coba lagi
            </Button>
          )}
        >
          {pesanGalatKantin(kegiatanQuery.error, 'Gagal memuat daftar kegiatan sekolah.')}
        </Alert>
      ) : items.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 3, textAlign: 'center' }}>
          <IconCalendarEvent size={32} />
          <Typography variant="subtitle1" fontWeight={600} sx={{ mt: 1 }}>
            Belum ada tagihan kegiatan sekolah aktif
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Program study tour atau kas kelas resmi yang diterbitkan sekolah akan tampil di sini.
          </Typography>
        </Paper>
      ) : (
        <Grid container spacing={2}>
          {items.map((keg) => (
            <Grid key={keg.id} size={{ xs: 12, sm: 6 }}>
              <Paper variant="outlined" sx={{ p: 2, height: '100%', display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                  <Chip size="small" label={labelJenisKegiatan(keg.jenis_kegiatan)} variant="outlined" />
                  {keg.sudah_bayar ? (
                    <Chip size="small" icon={<IconCheck size={14} />} label="Lunas" color="success" />
                  ) : keg.lewat_batas_bayar ? (
                    <Chip size="small" label="Lewat Batas" color="error" />
                  ) : (
                    <Chip size="small" label="Belum Bayar" color="warning" />
                  )}
                </Stack>

                <Box>
                  <Typography variant="subtitle1" fontWeight={700}>
                    {keg.nama_kegiatan}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" display="block">
                    Kode: {keg.kode_kegiatan}
                    {keg.nama_kelas ? ` · Kelas ${keg.nama_kelas}` : ' · Seluruh Murid'}
                  </Typography>
                </Box>

                <Typography variant="h5" fontWeight={700} color="primary.main">
                  {formatRupiah(keg.nominal_tagihan)}
                </Typography>

                {keg.batas_bayar && (
                  <Typography variant="caption" color="text.secondary">
                    Batas bayar: {formatWaktu(keg.batas_bayar, timeZone)}
                  </Typography>
                )}
                {keg.catatan && (
                  <Typography variant="body2" color="text.secondary">
                    {keg.catatan}
                  </Typography>
                )}

                <Box sx={{ mt: 'auto', pt: 1 }}>
                  {keg.sudah_bayar ? (
                    <Typography variant="caption" color="success.main" fontWeight={600}>
                      Dibayar pada {formatWaktu(keg.pembayaran?.dibuat_pada, timeZone)} ({keg.pembayaran?.kode_bayar})
                    </Typography>
                  ) : (
                    <Button
                      variant="contained"
                      size="small"
                      fullWidth
                      disabled={!keg.bisa_bayar || dompet?.is_aktif === false}
                      startIcon={<IconWallet size={16} />}
                      onClick={() => bukaDialogBayar(keg)}
                    >
                      Bayar Kegiatan
                    </Button>
                  )}
                </Box>
              </Paper>
            </Grid>
          ))}
        </Grid>
      )}

      {/* Dialog Pembayaran Kegiatan */}
      <Dialog
        open={Boolean(kegiatanDipilih)}
        onClose={() => !bayarMutation.isPending && setKegiatanDipilih(null)}
        maxWidth="xs"
        fullWidth
      >
        <Box component="form" onSubmit={handleBayar} noValidate>
          <DialogTitle>Bayar Kegiatan Sekolah</DialogTitle>
          <DialogContent dividers>
            <Stack spacing={1.75}>
              <Paper variant="outlined" sx={{ p: 1.5 }}>
                <Typography variant="subtitle2" fontWeight={700}>
                  {kegiatanDipilih?.nama_kegiatan}
                </Typography>
                <Typography variant="h6" fontWeight={700} color="primary.main">
                  {formatRupiah(kegiatanDipilih?.nominal_tagihan ?? 0)}
                </Typography>
              </Paper>

              {kunciBayar.entri && <Alert severity="warning">{kunciBayar.entri.pesan}</Alert>}
              {galatDialog && <Alert severity="error">{galatDialog}</Alert>}

              <Box>
                <CustomFormLabel sx={{ mt: 0 }}>Pilih Sumber Dana</CustomFormLabel>
                <Stack spacing={1}>
                  <Button
                    type="button"
                    variant={!sumberSakuId ? 'contained' : 'outlined'}
                    size="small"
                    onClick={() => setSumberSakuId('')}
                    sx={{ justifyContent: 'space-between' }}
                  >
                    <span>Saku Utama</span>
                    <strong>{formatRupiah(dompet?.saldo ?? 0)}</strong>
                  </Button>
                  {sakuKegiatanList.map((s) => (
                    <Button
                      key={s.id}
                      type="button"
                      variant={String(sumberSakuId) === String(s.id) ? 'contained' : 'outlined'}
                      size="small"
                      onClick={() => setSumberSakuId(String(s.id))}
                      sx={{ justifyContent: 'space-between' }}
                    >
                      <span>{`${s.nama_saku} (Saku Kegiatan)`}</span>
                      <strong>{formatRupiah(s.saldo)}</strong>
                    </Button>
                  ))}
                </Stack>
              </Box>

              <Box>
                <CustomFormLabel htmlFor="keg-pin-murid" sx={{ mt: 0 }}>
                  PIN Transaksi (6 Digit)
                </CustomFormLabel>
                <CustomOutlinedInput
                  id="keg-pin-murid"
                  type="password"
                  inputProps={{ inputMode: 'numeric', maxLength: 6 }}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Masukkan 6 digit PIN"
                  fullWidth
                />
              </Box>

              <Box>
                <CustomFormLabel htmlFor="keg-catatan-murid" sx={{ mt: 0 }}>
                  Catatan (Opsional)
                </CustomFormLabel>
                <CustomOutlinedInput
                  id="keg-catatan-murid"
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  inputProps={{ maxLength: BATAS_KANTIN.CATATAN_MAX }}
                  placeholder="Misal: Pembayaran study tour"
                  fullWidth
                />
              </Box>
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button onClick={() => setKegiatanDipilih(null)} disabled={bayarMutation.isPending}>
              Batal
            </Button>
            <Button type="submit" variant="contained" disabled={bayarMutation.isPending}>
              {bayarMutation.isPending ? 'Memproses...' : 'Konfirmasi Bayar'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
    </section>
  );
};

TabKegiatanMurid.propTypes = {
  sesiEmail: PropTypes.string,
  muridId: PropTypes.string,
  dompet: PropTypes.object,
  timeZone: PropTypes.string,
  onSesiHabis: PropTypes.func,
  onSegarkanDompet: PropTypes.func,
};

export default TabKegiatanMurid;
