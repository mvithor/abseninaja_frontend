// Dialog Tindak Lanjut satu murid: riwayat (paginasi) dan formulir. Catatan hanya pilihan baku dari `meta.kode_catatan`;
// tidak ada isian teks bebas. Satu-satunya panggilan per murid ada di sini, dan hanya selagi dialog dibuka.
import { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import {
  Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography,
} from '@mui/material';
import PanelHasilTidakPasti from 'src/components/alerts/PanelHasilTidakPasti';
import axiosInstance from 'src/utils/axiosInstance';
import {
  OPSI_KUERI_NAMA, ambilRiwayat, kirimTindakLanjut, kunciDaftarPerhatian, kunciRiwayat, kunciRiwayatMurid, pesanGalatKueri,
} from './apiKepalaSekolah';
import {
  STATUS_TINDAK_LANJUT, badanTindakLanjut, susunRiwayat, tanggalTampil,
} from './aturanKepalaSekolah';
import useKirimTindakLanjut, { namaKunciTindakLanjut } from './useKirimTindakLanjut';
import ChipTema from './komponen/ChipTema';
import { GalatKartu } from './komponen/KartuDashboard';

const PESAN_BERHASIL = 'Tindak lanjut disimpan.';

/** Hitung mundur satu detik per langkah; mengembalikan sisa detik (0 bila tidak ada jeda). */
function useJeda(awal) {
  const [sisa, setSisa] = useState(0);
  useEffect(() => { setSisa(awal?.detik ?? 0); }, [awal]);
  useEffect(() => {
    if (sisa <= 0) return undefined;
    const waktu = setTimeout(() => setSisa((n) => n - 1), 1000);
    return () => clearTimeout(waktu);
  }, [sisa]);
  return sisa;
}

const DialogTindakLanjut = ({
  userId, buka, murid, onTutup, onBerhasil, onSelesaiTutup,
}) => {
  const siswaId = murid?.siswaId ?? null;
  const [halaman, setHalaman] = useState(1);
  const [status, setStatus] = useState('');
  const [catatan, setCatatan] = useState('');
  const [galat, setGalat] = useState('');
  const [tandaJeda, setTandaJeda] = useState(null);
  const sisaJeda = useJeda(tandaJeda);

  // Dialog baru untuk murid lain: isian dan riwayat mulai dari awal.
  useEffect(() => {
    setHalaman(1); setStatus(''); setCatatan(''); setGalat(''); setTandaJeda(null);
  }, [siswaId]);

  const riwayat = useQuery({
    queryKey: kunciRiwayat(userId, siswaId, halaman),
    queryFn: () => ambilRiwayat(axiosInstance, siswaId, { halaman }),
    enabled: buka && Boolean(userId) && siswaId !== null,
    ...OPSI_KUERI_NAMA,
  });
  const isiRiwayat = riwayat.data ? susunRiwayat(riwayat.data) : null;
  const pilihan = isiRiwayat?.pilihanCatatan ?? [];

  const daftarKunciKueri = useMemo(
    () => [kunciRiwayatMurid(userId, siswaId), kunciDaftarPerhatian(userId)],
    [userId, siswaId],
  );
  const { kirim, mengirim, kunci } = useKirimTindakLanjut({
    namaKunci: namaKunciTindakLanjut(userId, siswaId),
    daftarKunciKueri,
    mutationFn: ({ badan }) => kirimTindakLanjut(axiosInstance, siswaId, badan),
    onBerhasil: () => { setGalat(''); onBerhasil(PESAN_BERHASIL); },
    onGagal: (info) => {
      setGalat(info.hasilTidakPasti ? '' : info.pesan);
      setTandaJeda(info.sibuk ? { detik: info.tunggu } : null);
    },
  });

  const badan = badanTindakLanjut({ status, catatan }, pilihan.map((p) => p.kode));
  const terkunci = kunci.terkunci;
  const bolehKirim = Boolean(badan) && !mengirim && !terkunci && sisaJeda <= 0;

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
            {isiRiwayat && (halaman > 1 || isiRiwayat.adaHalamanBerikutnya) && (
              <Box sx={{ display: 'flex', gap: 1, mt: 1.5 }}>
                <Button size="small" variant="outlined" disabled={halaman <= 1} onClick={() => setHalaman((n) => Math.max(1, n - 1))}>
                  Sebelumnya
                </Button>
                <Button size="small" variant="outlined" disabled={!isiRiwayat.adaHalamanBerikutnya} onClick={() => setHalaman((n) => n + 1)}>
                  Berikutnya
                </Button>
              </Box>
            )}
          </Box>

          <PanelHasilTidakPasti entri={kunci.entri} labelDaftar="riwayat" onMuatUlang={kunci.muatUlang} />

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
          {sisaJeda > 0 && <Typography variant="body2" role="status">{`Coba lagi dalam ${sisaJeda} detik.`}</Typography>}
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
