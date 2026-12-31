// Dialog Tindak Lanjut satu murid: riwayat (paginasi) dan formulir. Catatan hanya pilihan baku dari `meta.kode_catatan`;
// tidak ada isian teks bebas. Satu-satunya panggilan per murid ada di sini, dan hanya selagi dialog dibuka.
import { useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { onlineManager, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, TextField, Typography,
} from '@mui/material';
import PanelHasilTidakPasti from 'src/components/alerts/PanelHasilTidakPasti';
import { PESAN_MUAT_ULANG, buatGalatMuatUlang } from 'src/components/berkas/muatUlangDaftar';
import axiosInstance from 'src/utils/axiosInstance';
import { muatUlangLaluBukaKunci, penyimpanKunciHasilTidakPasti } from 'src/utils/hasilTidakPasti';
import {
  LIMIT_RIWAYAT, OPSI_KUERI_NAMA, ambilRiwayat, bacaGalat, kirimTindakLanjut, kunciDaftarPerhatian, kunciRiwayat, kunciRiwayatMurid,
  kunciSemuaHitungan,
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
  // Riwayat disembunyikan sesudah akses ditolak atau audit gagal (pada GET aktif, GET pemulihan, dan POST).
  const [blokir, setBlokir] = useState(null);
  const muridIdSaatIni = useRef(siswaId);
  muridIdSaatIni.current = siswaId;
  // Tenggat Retry-After disimpan per sesi dan cakupan (bukan di dialog), jadi tetap berlaku saat pindah murid atau layar.
  const sisaTenggat = useSisaTenggat(CAKUPAN.semua, CAKUPAN.tulis);

  // Dialog baru untuk murid lain: isian dan riwayat mulai dari awal.
  useEffect(() => {
    setHalaman(1); setStatus(''); setCatatan(''); setGalat(''); setGalatTulis(null); setBlokir(null);
  }, [siswaId]);

  const riwayat = useQuery({
    queryKey: kunciRiwayat(userId, siswaId, halaman),
    queryFn: ({ signal }) => ambilRiwayat(axiosInstance, siswaId, { halaman, signal }),
    enabled: buka && Boolean(userId) && siswaId !== null,
    ...OPSI_KUERI_NAMA,
  });
  // Penolakan akses (403) mengikuti halaman terlarang yang ada, untuk GET maupun POST.
  useArahkanBilaTerlarang(riwayat.error, galatTulis ? { info: galatTulis } : null);
  // Riwayat lama tidak dirender bersama pesan galat (akses ditolak, audit gagal, atau penyegaran gagal).
  const riwayatTerblokir = riwayat.isError || blokir !== null;
  const pesanBlokir = riwayat.isError ? pesanGalatKueri(riwayat) : blokir?.pesan ?? '';
  const isiRiwayat = riwayat.data && !riwayatTerblokir ? susunRiwayat(riwayat.data) : null;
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
    onBerhasil: () => { setGalat(''); setGalatTulis(null); setBlokir(null); onBerhasil(PESAN_BERHASIL); },
    onGagal: (info) => {
      setGalatTulis(info);
      setGalat(info.hasilTidakPasti ? '' : info.pesan);
      // Satu penanganan untuk akses ditolak dan audit gagal: riwayat disembunyikan, 403 mengarah ke halaman terlarang.
      if (info.tanpaAkses || info.auditTidakTersedia) setBlokir({ pesan: info.pesan });
    },
  });

  /**
   * Pemeriksaan sesudah hasil simpan belum pasti. Urutannya wajib: (1) batalkan GET halaman 1 yang mungkin sedang berjalan
   * (dimulai sebelum POST, jadi bisa mendahului catatan yang baru tersimpan) dan teruskan pembatalan ke HTTP lewat
   * AbortSignal; (2) paksa GET BARU halaman 1 murid yang sama (limit yang sama, tanpa retry, retensi sama dengan riwayat),
   * tidak pernah memakai promise yang sedang berjalan; (3) pastikan jawabannya menjadi data panel pasangan sesi dan murid
   * yang sama; (4) pindahkan layar ke halaman 1. Kunci kirim ulang baru terbuka sesudah semuanya berhasil. Kegagalan 403
   * atau audit menyembunyikan riwayat dan tetap mengunci; percobaan ulang yang berhasil membuka kunci.
   */
  const pulihkan = () => muatUlangLaluBukaKunci({
    kunci: namaKunci,
    queryClient,
    daftarKunciKueri,
    muatUlang: async (qc) => {
      if (!onlineManager.isOnline()) throw buatGalatMuatUlang(PESAN_MUAT_ULANG.luring);
      const sesi = penyimpanKunciHasilTidakPasti.sesi();
      const kunciHalaman1 = kunciRiwayat(userId, siswaId, 1);
      await qc.cancelQueries({ queryKey: kunciHalaman1 });
      let dimulaiBaru = false;
      const mulaiMs = Date.now();
      try {
        await qc.fetchQuery({
          queryKey: kunciHalaman1,
          queryFn: ({ signal }) => {
            dimulaiBaru = true;
            return ambilRiwayat(axiosInstance, siswaId, { halaman: 1, limit: LIMIT_RIWAYAT, signal });
          },
          staleTime: 0,
          retry: false,
          gcTime: OPSI_KUERI_NAMA.gcTime,
        });
      } catch (err) {
        const info = err?.info ?? bacaGalat(err);
        if (info.tanpaAkses || info.auditTidakTersedia) {
          setBlokir({ pesan: err?.pesanPengguna ?? info.pesan });
          setGalatTulis(info);
        }
        throw buatGalatMuatUlang(PESAN_MUAT_ULANG.gagal);
      }
      // Jawaban harus berasal dari GET baru, dan milik sesi serta murid yang sama dengan dialog saat ini.
      const keadaan = qc.getQueryState(kunciHalaman1);
      if (!dimulaiBaru
        || sesi !== penyimpanKunciHasilTidakPasti.sesi()
        || muridIdSaatIni.current !== siswaId
        || keadaan?.status !== 'success'
        || (keadaan.dataUpdatedAt ?? 0) < mulaiMs) {
        throw buatGalatMuatUlang(PESAN_MUAT_ULANG.gagal);
      }
      setBlokir(null);
      setHalaman(1);
      // Daftar perlu perhatian ikut disegarkan (status terakhir murid); kegagalannya tidak menahan kunci.
      qc.invalidateQueries({ queryKey: kunciDaftarPerhatian(userId) });
      qc.invalidateQueries({ queryKey: kunciSemuaHitungan(userId) });
    },
  });

  const badan = badanTindakLanjut({ status, catatan }, pilihan.map((p) => p.kode));
  const terkunci = kunci.terkunci;
  // `Select` MUI bukan `<select>`: `disabled` pada fieldset tidak mengenainya. Dikunci sendiri, dan daftar yang sedang
  // terbuka ditutup (dan tidak terbuka lagi sendiri saat kunci lepas).
  const [daftarTerbuka, setDaftarTerbuka] = useState(null);
  if (terkunci && daftarTerbuka !== null) setDaftarTerbuka(null);
  const kendaliDaftar = (nama) => ({
    displayEmpty: true,
    open: !terkunci && daftarTerbuka === nama,
    onOpen: () => setDaftarTerbuka(nama),
    onClose: () => setDaftarTerbuka(null),
  });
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
            {riwayatTerblokir && (
              <GalatKartu pesan={pesanBlokir} onUlang={() => { setBlokir(null); riwayat.refetch(); }} />
            )}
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
              disabled={terkunci}
              slotProps={{ select: kendaliDaftar('status'), inputLabel: { shrink: true } }}
              fullWidth
            >
              <MenuItem value="">Pilih status</MenuItem>
              {STATUS_TINDAK_LANJUT.map((s) => <MenuItem key={s.nilai} value={s.nilai}>{s.label}</MenuItem>)}
            </TextField>
            <TextField
              select
              label="Catatan"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              disabled={terkunci || pilihan.length === 0}
              helperText={pilihan.length === 0 ? 'Pilihan catatan tersedia setelah riwayat dimuat.' : 'Pilihan baku. Tanpa teks bebas.'}
              slotProps={{ select: kendaliDaftar('catatan'), inputLabel: { shrink: true } }}
              fullWidth
            >
              <MenuItem value="">Tanpa catatan</MenuItem>
              {pilihan.map((p) => <MenuItem key={p.kode} value={p.kode}>{p.label}</MenuItem>)}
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
