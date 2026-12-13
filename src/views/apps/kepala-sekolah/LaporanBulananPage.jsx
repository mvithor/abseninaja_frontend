// Laporan Bulanan: ringkasan angka satu bulan dan unduhan PDF. HANYA persona kepala sekolah (rute di bawah
// dashboard/kepala-sekolah dengan portal kepala-sekolah). Nama murid dan guru hanya ada di dalam PDF.
import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Alert, Box, Button, Checkbox, CircularProgress, FormControlLabel, FormGroup, MenuItem, Typography,
} from '@mui/material';
import { IconDownload } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import CustomTextField from 'src/components/forms/theme-elements/CustomTextField';
import axiosInstance from 'src/utils/axiosInstance';
import {
  LAMPIRAN, PESAN_BELUM_ADA_CATATAN, TEKS_LAMPIRAN, bulanBawaan, labelBulanPanjang, peringatanBulan, pilihanBulan, statusBulan,
  susunAngkaUtama,
} from 'src/apps/kepala-sekolah/aturanLaporanBulanan';
import {
  OPSI_KUERI_LAPORAN, ambilLaporanBulanan, kunciLaporanBulanan, pesanBatasLaju, unduhLaporanBulanan,
} from 'src/apps/kepala-sekolah/apiLaporanBulanan';
import { PESAN_SIAP_COBA_LAGI } from 'src/apps/kepala-sekolah/apiKinerjaGuru';
import { CAKUPAN } from 'src/apps/kepala-sekolah/tenggat';
import useSisaTenggat from 'src/apps/kepala-sekolah/useSisaTenggat';
import { useArahkanBilaTerlarang, usePenggunaKepsek } from 'src/apps/kepala-sekolah/usePenggunaKepsek';
import KartuDashboard from 'src/apps/kepala-sekolah/komponen/KartuDashboard';
import { GAYA_KARTU } from 'src/apps/kepala-sekolah/komponen/gaya';

const UNDUHAN_AWAL = Object.freeze({ sedang: false, galat: null, nama: '' });

export const LaporanBulananPage = () => {
  const { userId, hariIni } = usePenggunaKepsek();
  const [bulan, setBulan] = useState(() => bulanBawaan(hariIni));
  const [lampiran, setLampiran] = useState(() => LAMPIRAN.map((l) => l.nomor));
  const [unduhan, setUnduhan] = useState(UNDUHAN_AWAL);
  // Kunci sinkron: dua klik pada satu putaran render tidak boleh mengirim dua permintaan.
  const sedangRef = useRef(false);
  const pengontrolRef = useRef(null);
  useEffect(() => () => pengontrolRef.current?.abort(), []);

  // Bulan yang belum berjalan ditolak server, jadi tidak pernah dikirim.
  const belumBerjalan = statusBulan(bulan, hariIni) === 'depan';
  const kueri = useQuery({
    queryKey: kunciLaporanBulanan(userId, bulan),
    queryFn: ({ signal }) => ambilLaporanBulanan(axiosInstance, bulan, signal),
    enabled: Boolean(userId) && !belumBerjalan,
    ...OPSI_KUERI_LAPORAN,
  });
  useArahkanBilaTerlarang(kueri.error, { info: unduhan.galat });

  // Selama Retry-After berlaku semua tombol kirim terkunci, dan pesan 429 menghitung mundur.
  const sisa = useSisaTenggat(CAKUPAN.laporanBulanan);
  const tertahan = sisa > 0;
  const pesanGalat = (info) => {
    if (info.jenis !== 'batas_laju') return info.pesan;
    return tertahan ? pesanBatasLaju(sisa) : PESAN_SIAP_COBA_LAGI;
  };

  const galat = kueri.isError ? kueri.error.info : null;
  const tanpaSemester = galat?.jenis === 'tanpa_semester';
  const ringkasan = kueri.data ?? null;
  const tidakBisaDiunduh = !userId || belumBerjalan || tanpaSemester || galat?.jenis === 'belum_tersedia' || tertahan;
  // Tombol yang terkunci harus punya penjelasan, juga bila tidak ada pesan 429 yang sedang tampil (mis. bulan dari cache).
  const perluKeteranganTenggat = tertahan && unduhan.galat?.jenis !== 'batas_laju'
    && !(galat?.jenis === 'batas_laju' && !belumBerjalan);
  const peringatan = peringatanBulan(bulan, hariIni);

  const unduh = async () => {
    if (sedangRef.current || tidakBisaDiunduh) return;
    sedangRef.current = true;
    const pengontrol = new AbortController();
    pengontrolRef.current = pengontrol;
    setUnduhan({ ...UNDUHAN_AWAL, sedang: true });
    try {
      const hasil = await unduhLaporanBulanan(axiosInstance, { bulan, lampiran }, { signal: pengontrol.signal });
      setUnduhan({ ...UNDUHAN_AWAL, nama: hasil.dibatalkan ? '' : hasil.nama });
    } catch (err) {
      setUnduhan({ ...UNDUHAN_AWAL, galat: err.info ?? { pesan: err.message, bisaCobaLagi: true } });
    } finally {
      sedangRef.current = false;
    }
  };

  const pilihBulan = (e) => {
    setBulan(e.target.value);
    setUnduhan(UNDUHAN_AWAL);
  };
  const ubahLampiran = (nomor) => (e) => {
    const { checked } = e.target;
    setLampiran((lama) => (checked ? [...lama, nomor] : lama.filter((n) => n !== nomor)));
  };

  return (
    <PageContainer title="Laporan Bulanan" description="Ringkasan kehadiran bulanan dan unduhan laporan PDF">
      <Box component="header" sx={{ mb: 2.5 }}>
        <Typography component="h1" variant="h4" fontWeight={700}>Laporan Bulanan</Typography>
        <Typography variant="body2" color="text.secondary">Ringkasan kehadiran satu bulan dan laporan lengkap dalam PDF</Typography>
      </Box>

      <Box sx={{ display: 'grid', gap: 2 }}>
        <Box sx={{ maxWidth: 260 }}>
          <CustomTextField
            select
            fullWidth
            id="bulan-laporan"
            label="Bulan laporan"
            value={bulan}
            onChange={pilihBulan}
            disabled={unduhan.sedang}
          >
            {pilihanBulan(hariIni).map((p) => <MenuItem key={p.nilai} value={p.nilai}>{p.label}</MenuItem>)}
          </CustomTextField>
        </Box>

        {peringatan && <Alert severity="warning">{peringatan}</Alert>}

        {!belumBerjalan && tanpaSemester && <Alert severity="info">{galat.pesan}</Alert>}
        {!belumBerjalan && !tanpaSemester && (
          <KartuDashboard
            judul={`Ringkasan ${labelBulanPanjang(bulan)}`}
            memuat={Boolean(userId) && kueri.isLoading}
            galat={galat ? pesanGalat(galat) : ''}
            onUlang={galat?.bisaCobaLagi ? () => kueri.refetch() : undefined}
            ulangTerkunci={tertahan}
            hasilTersimpan={Boolean(ringkasan)}
            tinggiMuat={160}
          >
            {ringkasan && (
              <>
                {ringkasan.kosong && <Alert severity="info" sx={{ mb: 1.5 }}>{PESAN_BELUM_ADA_CATATAN}</Alert>}
                <Box
                  component="dl"
                  sx={{
                    display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' }, gap: 2, m: 0,
                  }}
                >
                  {susunAngkaUtama(ringkasan).map((a) => (
                    <Box key={a.label} sx={{ minWidth: 0 }}>
                      <Typography component="dt" variant="body2" color="text.secondary">{a.label}</Typography>
                      <Typography component="dd" variant="h5" fontWeight={700} sx={{ m: 0 }}>{a.nilai}</Typography>
                      <Typography component="dd" variant="caption" color="text.secondary" sx={{ m: 0, display: 'block' }}>{a.bantu}</Typography>
                    </Box>
                  ))}
                </Box>
                {ringkasan.peringatan.map((p) => (
                  <Alert key={p.kode} severity="warning" sx={{ mt: 1.5 }}>{p.teks}</Alert>
                ))}
              </>
            )}
          </KartuDashboard>
        )}

        <Box component="section" aria-labelledby="judul-unduh-laporan" sx={GAYA_KARTU}>
          <Typography id="judul-unduh-laporan" component="h2" variant="subtitle1" fontWeight={600} sx={{ mb: 1 }}>
            Unduh laporan (PDF)
          </Typography>
          <FormGroup aria-label="Lampiran yang disertakan">
            {LAMPIRAN.map((l) => (
              <FormControlLabel
                key={l.nomor}
                label={l.label}
                disabled={unduhan.sedang}
                control={<Checkbox checked={lampiran.includes(l.nomor)} onChange={ubahLampiran(l.nomor)} />}
              />
            ))}
          </FormGroup>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 1.5 }}>{TEKS_LAMPIRAN}</Typography>

          {unduhan.galat && (
            <Alert
              severity="error"
              role="alert"
              sx={{ mb: 1.5, alignItems: 'center' }}
              action={unduhan.galat.bisaCobaLagi ? (
                <Button color="inherit" size="small" onClick={unduh} disabled={tertahan}>Coba lagi</Button>
              ) : null}
            >
              {pesanGalat(unduhan.galat)}
            </Alert>
          )}
          {unduhan.nama && <Alert severity="success" sx={{ mb: 1.5 }}>{`${unduhan.nama} sudah diunduh.`}</Alert>}
          {perluKeteranganTenggat && <Alert severity="warning" sx={{ mb: 1.5 }}>{pesanBatasLaju(sisa)}</Alert>}

          <Button
            variant="contained"
            startIcon={unduhan.sedang ? <CircularProgress size={16} color="inherit" /> : <IconDownload size={16} aria-hidden="true" />}
            onClick={unduh}
            disabled={unduhan.sedang || tidakBisaDiunduh}
          >
            {unduhan.sedang ? 'Menyiapkan PDF...' : 'Unduh PDF'}
          </Button>
        </Box>
      </Box>
    </PageContainer>
  );
};

export default LaporanBulananPage;
