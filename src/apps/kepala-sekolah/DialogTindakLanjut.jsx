// Dialog Tindak Lanjut satu murid: riwayat (paginasi) dan formulir. Catatan hanya pilihan baku dari `meta.kode_catatan`;
// tidak ada isian teks bebas. Satu-satunya panggilan per murid ada di sini, dan hanya selagi dialog dibuka.
import { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { onlineManager, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography,
} from '@mui/material';
import PanelHasilTidakPasti from 'src/components/alerts/PanelHasilTidakPasti';
import { PESAN_MUAT_ULANG, buatGalatMuatUlang } from 'src/components/berkas/muatUlangDaftar';
import axiosInstance from 'src/utils/axiosInstance';
import { muatUlangLaluBukaKunci } from 'src/utils/hasilTidakPasti';
import {
  LIMIT_RIWAYAT, OPSI_KUERI_NAMA, ambilRiwayat, kirimTindakLanjut, kunciDaftarPerhatian, kunciRiwayat, kunciRiwayatMurid,
  pesanGalatKueri,
} from './apiKepalaSekolah';
import {
  STATUS_TINDAK_LANJUT, badanTindakLanjut, bolehHalamanBerikutnya, susunRiwayat, tanggalTampil,
} from './aturanKepalaSekolah';
import { CAKUPAN } from './tenggat';
import useKirimTindakLanjut, { namaKunciTindakLanjut } from './useKirimTindakLanjut';
import useSisaTenggat from './useSisaTenggat';
import { useArahkanBilaTerlarang } from './usePenggunaKepsek';
import ChipTema from './komponen/ChipTema';
import KeteranganMeta from './komponen/KeteranganMeta';
import { GalatKartu } from './komponen/KartuDashboard';

const PESAN_BERHASIL = 'Tindak lanjut disimpan.';

const DialogTindakLanjut = ({
  userId, buka, murid, onTutup, onBerhasil, onSelesaiTutup,
}) => {
  const queryClient = useQueryClient();
  const siswaId = murid?.siswaId ?? null;
  const [halaman, setHalaman] = useState(1);
  const [status, setStatus] = useState('');
  const [catatan, setCatatan] = useState('');
  const [galat, setGalat] = useState('');
  const [galatTulis, setGalatTulis] = useState(null);
  // Tenggat Retry-After disimpan per sesi dan cakupan (bukan di dialog), jadi tetap berlaku saat pindah murid atau layar.
  const sisaTenggat = useSisaTenggat(CAKUPAN.semua, CAKUPAN.tulis);

  // Dialog baru untuk murid lain: isian dan riwayat mulai dari awal.
  useEffect(() => {
    setHalaman(1); setStatus(''); setCatatan(''); setGalat(''); setGalatTulis(null);
  }, [siswaId]);

  const riwayat = useQuery({
    queryKey: kunciRiwayat(userId, siswaId, halaman),
    queryFn: () => ambilRiwayat(axiosInstance, siswaId, { halaman }),
    enabled: buka && Boolean(userId) && siswaId !== null,
    ...OPSI_KUERI_NAMA,
  });
  // Penolakan akses (403) mengikuti halaman terlarang yang ada, untuk GET maupun POST.
  useArahkanBilaTerlarang(riwayat.error, galatTulis ? { info: galatTulis } : null);
  // Riwayat lama tidak dirender bersama pesan galat (akses ditolak, audit gagal, atau penyegaran gagal).
  const isiRiwayat = riwayat.data && !riwayat.isError ? susunRiwayat(riwayat.data) : null;
  const pilihan = isiRiwayat?.pilihanCatatan ?? [];

  const daftarKunciKueri = useMemo(
    () => [kunciRiwayatMurid(userId, siswaId), kunciDaftarPerhatian(userId)],
    [userId, siswaId],
  );
  const namaKunci = namaKunciTindakLanjut(userId, siswaId);
  const { kirim, mengirim, kunci } = useKirimTindakLanjut({
    namaKunci,
    daftarKunciKueri,
    mutationFn: ({ badan }) => kirimTindakLanjut(axiosInstance, siswaId, badan),
    onBerhasil: () => { setGalat(''); setGalatTulis(null); onBerhasil(PESAN_BERHASIL); },
    onGagal: (info) => {
      setGalatTulis(info);
      setGalat(info.hasilTidakPasti ? '' : info.pesan);
    },
  });

  /**
   * Pemeriksaan sesudah hasil simpan belum pasti: SELALU memuat halaman 1 riwayat murid yang sama (limit yang sama, paling
   * baru dulu), apa pun halaman yang sedang tampil. Kunci kirim ulang baru terbuka sesudah halaman itu berhasil dimuat
   * dan layar berpindah ke halaman 1.
   */
  const pulihkan = () => muatUlangLaluBukaKunci({
    kunci: namaKunci,
    queryClient,
    daftarKunciKueri,
    muatUlang: async (qc) => {
      if (!onlineManager.isOnline()) throw buatGalatMuatUlang(PESAN_MUAT_ULANG.luring);
      try {
        await qc.fetchQuery({
          queryKey: kunciRiwayat(userId, siswaId, 1),
          queryFn: () => ambilRiwayat(axiosInstance, siswaId, { halaman: 1, limit: LIMIT_RIWAYAT }),
          staleTime: 0,
        });
      } catch {
        throw buatGalatMuatUlang(PESAN_MUAT_ULANG.gagal);
      }
      setHalaman(1);
      // Daftar perlu perhatian ikut disegarkan (status terakhir murid); kegagalannya tidak menahan kunci.
      qc.invalidateQueries({ queryKey: kunciDaftarPerhatian(userId) });
    },
  });

  const badan = badanTindakLanjut({ status, catatan }, pilihan.map((p) => p.kode));
  const terkunci = kunci.terkunci;
  const bolehKirim = Boolean(badan) && !mengirim && !terkunci && sisaTenggat <= 0;

  const kirimFormulir = (e) => {
    e.preventDefault();
    if (!bolehKirim) return;
    setGalat('');
    kirim({ badan });
  };

  return (
    <Dialog
      open={buka}
      onClose={mengirim ? undefined : onTutup}
      fullWidth
      maxWidth="sm"
      aria-labelledby="judul-tindak-lanjut"
      slotProps={{ transition: { onExited: onSelesaiTutup } }}
    >
      <DialogTitle id="judul-tindak-lanjut" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
        {`Tindak lanjut: ${murid?.nama ?? ''}`}
      </DialogTitle>
      <Box component="form" onSubmit={kirimFormulir} noValidate>
        <DialogContent sx={{ display: 'grid', gap: 2 }}>
          <Typography variant="body2">{murid?.kelas}</Typography>

          <Box component="section" aria-labelledby="judul-riwayat">
            <Typography id="judul-riwayat" component="h3" variant="subtitle2" fontWeight={600} sx={{ mb: 1 }}>Riwayat</Typography>
            {riwayat.isLoading && <CircularProgress size={22} aria-label="Memuat riwayat" />}
            {riwayat.isError && <GalatKartu pesan={pesanGalatKueri(riwayat)} onUlang={() => riwayat.refetch()} />}
            {isiRiwayat && isiRiwayat.baris.length === 0 && (
              <Typography variant="body2">Belum ada tindak lanjut untuk murid ini.</Typography>
            )}
            {isiRiwayat && isiRiwayat.baris.length > 0 && (
              <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gap: 1 }}>
                {isiRiwayat.baris.map((b) => (
                  <Box component="li" key={b.kunci} sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
                    <ChipTema label={b.statusLabel} warna={b.statusWarna} />
                    {b.catatanLabel && <Typography variant="body2">{b.catatanLabel}</Typography>}
                    {b.tanggal && <Typography variant="caption" color="text.secondary">{tanggalTampil(b.tanggal)}</Typography>}
                  </Box>
                ))}
              </Box>
            )}
            {isiRiwayat && <KeteranganMeta judul="Riwayat tindak lanjut" meta={riwayat.data.meta} />}
            {isiRiwayat && (halaman > 1 || isiRiwayat.adaHalamanBerikutnya) && (
              <Box sx={{ display: 'flex', gap: 1, mt: 1.5 }}>
                <Button size="small" variant="outlined" disabled={halaman <= 1} onClick={() => setHalaman((n) => Math.max(1, n - 1))}>
                  Sebelumnya
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  disabled={!bolehHalamanBerikutnya(isiRiwayat.adaHalamanBerikutnya, halaman)}
                  onClick={() => setHalaman((n) => n + 1)}
                >
                  Berikutnya
                </Button>
              </Box>
            )}
          </Box>

          <PanelHasilTidakPasti entri={kunci.entri} labelDaftar="riwayat" onMuatUlang={pulihkan} />

          <Box component="fieldset" sx={{ border: 0, p: 0, m: 0, display: 'grid', gap: 2 }} disabled={terkunci}>
            <Box component="legend" sx={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
              Catat tindak lanjut baru
            </Box>
            <TextField
              select
              required
              label="Status tindak lanjut"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
              fullWidth
            >
              <option value="">Pilih status</option>
              {STATUS_TINDAK_LANJUT.map((s) => <option key={s.nilai} value={s.nilai}>{s.label}</option>)}
            </TextField>
            <TextField
              select
              label="Catatan"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              disabled={pilihan.length === 0}
              helperText={pilihan.length === 0 ? 'Pilihan catatan tersedia setelah riwayat dimuat.' : 'Pilihan baku. Tanpa teks bebas.'}
              slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
              fullWidth
            >
              <option value="">Tanpa catatan</option>
              {pilihan.map((p) => <option key={p.kode} value={p.kode}>{p.label}</option>)}
            </TextField>
          </Box>

          {galat && <Alert severity="error" role="alert">{galat}</Alert>}
          {sisaTenggat > 0 && <Typography variant="body2" role="status">{`Coba lagi dalam ${sisaTenggat} detik.`}</Typography>}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button type="button" variant="outlined" color="inherit" onClick={onTutup} disabled={mengirim}>Tutup</Button>
          <Button type="submit" variant="contained" disabled={!bolehKirim} aria-busy={mengirim || undefined}>
            {mengirim ? <CircularProgress size={20} color="inherit" aria-label="Menyimpan" /> : 'Simpan tindak lanjut'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
};

DialogTindakLanjut.propTypes = {
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  buka: PropTypes.bool.isRequired,
  murid: PropTypes.shape({
    siswaId: PropTypes.number.isRequired, nama: PropTypes.string, kelas: PropTypes.string,
  }),
  onTutup: PropTypes.func.isRequired,
  onBerhasil: PropTypes.func.isRequired,
  onSelesaiTutup: PropTypes.func,
};

export default DialogTindakLanjut;
