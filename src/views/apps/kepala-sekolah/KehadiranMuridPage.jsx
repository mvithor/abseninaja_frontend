// Kehadiran Murid (K2, paket DK-A): tren 7 atau 30 hari dan alpa per kelas pada satu tanggal.
// Satu panggilan per parameter; tidak ada panggilan per kelas.
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Alert, Box, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, ToggleButton, ToggleButtonGroup, Typography,
} from '@mui/material';
import PageContainer from 'src/components/container/PageContainer';
import PemilihTanggal from 'src/components/forms/pemilih/PemilihTanggal';
import { tanggalKeYMD, ymdKeTanggal } from 'src/components/forms/pemilih/formatPemilih';
import axiosInstance from 'src/utils/axiosInstance';
import { formatTanggal } from 'src/apps/agenda-akademik/aturanAgenda';
import {
  OPSI_KUERI, ambilPerKelas, ambilTren, kunciPerKelas, kunciTren, pesanGalatKueri,
} from 'src/apps/kepala-sekolah/apiKepalaSekolah';
import {
  BATAS_TANGGAL, PESAN_BELUM_ADA_DATA_TANGGAL, PESAN_SEMESTER_BELUM_DIATUR, PILIHAN_HARI_TREN, hariTrenAman, pesanTanggal, semesterBelumDiatur, susunPerKelas, susunTren,
} from 'src/apps/kepala-sekolah/aturanKepalaSekolah';
import { useArahkanBilaTerlarang, usePenggunaKepsek } from 'src/apps/kepala-sekolah/usePenggunaKepsek';
import KartuDashboard from 'src/apps/kepala-sekolah/komponen/KartuDashboard';
import GrafikTren from 'src/apps/kepala-sekolah/komponen/GrafikTren';

const TEKS_BANTU_KELAS = (
  'Alpa dan tercatat memakai kelas pada saat absensi dicatat. Murid saat ini memakai kelas murid sekarang, '
  + 'jadi angkanya dapat berbeda bila murid pindah kelas.'
);

export const KehadiranMuridPage = () => {
  const { userId, hariIni } = usePenggunaKepsek();
  const aktif = Boolean(userId);
  const [hari, setHari] = useState(7);
  const [tanggal, setTanggal] = useState(hariIni);

  const galatTanggal = pesanTanggal(tanggal, hariIni);
  const batas = useMemo(() => ({
    min: ymdKeTanggal(BATAS_TANGGAL.min),
    maks: ymdKeTanggal(hariIni),
  }), [hariIni]);

  const tren = useQuery({
    queryKey: kunciTren(userId, hari),
    queryFn: ({ signal }) => ambilTren(axiosInstance, hari, signal),
    enabled: aktif,
    ...OPSI_KUERI,
  });
  // Tanggal tidak sah atau sesudah hari ini tidak pernah dikirim.
  const perKelas = useQuery({
    queryKey: kunciPerKelas(userId, tanggal),
    queryFn: ({ signal }) => ambilPerKelas(axiosInstance, tanggal, signal),
    enabled: aktif && galatTanggal === null,
    ...OPSI_KUERI,
  });
  useArahkanBilaTerlarang(tren.error, perKelas.error);

  const polaTren = tren.data ? susunTren(tren.data.data) : null;
  const kelas = perKelas.data ? susunPerKelas(perKelas.data) : null;

  const ubahTanggal = (nilai) => setTanggal(tanggalKeYMD(nilai));

  return (
    <PageContainer title="Kehadiran Murid" description="Tren kehadiran dan alpa per kelas">
      <Box component="header" sx={{ mb: 2.5 }}>
        <Typography component="h1" variant="h4" fontWeight={700}>Kehadiran Murid</Typography>
        <Typography variant="body2" color="text.secondary">Tren kehadiran dan alpa per kelas</Typography>
      </Box>

      <Box sx={{ display: 'grid', gap: 2 }}>
        <KartuDashboard
          judul={`Tren kehadiran ${hari} hari`}
          meta={tren.data?.meta}
          memuat={tren.isLoading}
          galat={pesanGalatKueri(tren)}
          onUlang={() => tren.refetch()}
          hasilTersimpan={Boolean(tren.data)}
          tinggiMuat={160}
          aksi={(
            <ToggleButtonGroup
              exclusive
              size="small"
              value={hari}
              onChange={(_e, nilai) => { if (nilai !== null) setHari(hariTrenAman(nilai)); }}
              aria-label="Rentang tren"
            >
              {PILIHAN_HARI_TREN.map((n) => (
                <ToggleButton key={n} value={n} sx={{ px: 1.5, fontWeight: 500 }}>{`${n} hari`}</ToggleButton>
              ))}
            </ToggleButtonGroup>
          )}
        >
          {tren.data && semesterBelumDiatur(tren.data.meta) && (
            <Alert severity="info" sx={{ mb: 1.5 }}>{PESAN_SEMESTER_BELUM_DIATUR}</Alert>
          )}
          {polaTren && !polaTren.adaData && (
            <Typography variant="body2" sx={{ mb: 1.5 }}>
              {polaTren.semuaLibur ? `Libur selama ${hari} hari terakhir, tanpa data kehadiran.` : `Belum ada data kehadiran pada ${hari} hari terakhir.`}
            </Typography>
          )}
          {/* Rentang tanpa angka tetap menampilkan tanggal dan statusnya (pola libur, bingkai tanpa data, dan tabel). */}
          {polaTren && polaTren.titik.length > 0 && <GrafikTren tren={polaTren} />}
        </KartuDashboard>

        {/* Kontrol tanggal terpisah dari isi hasil: tetap ada walau hasil galat atau disembunyikan. */}
        <Box sx={{ maxWidth: 260 }}>
          <PemilihTanggal
            id="tanggal-per-kelas"
            name="tanggal"
            value={ymdKeTanggal(tanggal) ?? null}
            onChange={ubahTanggal}
            minDate={batas.min}
            maxDate={batas.maks}
            error={galatTanggal !== null}
            helperText={galatTanggal ?? undefined}
            slotProps={{ textField: { inputProps: { 'aria-label': 'Tanggal alpa per kelas' } } }}
          />
        </Box>

        <KartuDashboard
          judul="Alpa per kelas"
          meta={perKelas.data?.meta}
          memuat={aktif && galatTanggal === null && perKelas.isLoading}
          galat={galatTanggal === null ? pesanGalatKueri(perKelas) : ''}
          onUlang={() => perKelas.refetch()}
          hasilTersimpan={Boolean(perKelas.data)}
          tinggiMuat={160}
        >
          {galatTanggal === null && kelas && semesterBelumDiatur(perKelas.data.meta) && (
            <Alert severity="info" sx={{ mb: 1.5 }}>{PESAN_SEMESTER_BELUM_DIATUR}</Alert>
          )}
          {galatTanggal === null && kelas?.libur && (
            <Box>
              <Typography variant="h5" fontWeight={700}>Hari libur</Typography>
              <Typography variant="body2">{`${formatTanggal(tanggal)} bukan hari sekolah, jadi tidak ada angka alpa.`}</Typography>
            </Box>
          )}
          {galatTanggal === null && kelas && !kelas.libur && kelas.baris.length === 0 && (
            <Typography variant="body2">Belum ada data kelas untuk tanggal ini.</Typography>
          )}
          {galatTanggal === null && kelas && !kelas.libur && kelas.baris.length > 0 && (
            <>
              {kelas.tanpaData && <Alert severity="info" sx={{ mb: 1.5 }}>{PESAN_BELUM_ADA_DATA_TANGGAL}</Alert>}
              <TableContainer sx={{ overflowX: 'hidden' }}>
                <Table size="small" sx={{ tableLayout: 'fixed' }} aria-label={`Alpa per kelas, ${formatTanggal(tanggal)}`}>
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ width: '34%', fontWeight: 600 }}>Kelas</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 600 }}>Alpa</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 600 }}>Tercatat</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 600 }}>Murid saat ini</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {kelas.baris.map((b) => (
                      <TableRow key={b.kunci}>
                        <TableCell sx={{ overflowWrap: 'anywhere' }}>{b.kelas}</TableCell>
                        <TableCell align="right">{b.alpa ?? '-'}</TableCell>
                        <TableCell align="right">{b.tercatat ?? '-'}</TableCell>
                        <TableCell align="right">{b.murid ?? '-'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
              <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>{TEKS_BANTU_KELAS}</Typography>
            </>
          )}
        </KartuDashboard>
      </Box>
    </PageContainer>
  );
};

export default KehadiranMuridPage;
