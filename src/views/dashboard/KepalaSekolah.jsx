// Ringkasan dashboard kepala sekolah (K1, paket DK-A). Panggilan: /ringkasan, tren 7 hari, dan alpa per kelas hari ini
// (tiga panggilan, tidak ada yang per baris). Angka dihitung server; layar hanya menata dan memberi label.
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Alert, Box, Button, Grid, Typography } from '@mui/material';
import {
  IconArrowRight, IconBuildingCommunity, IconHelp, IconUserExclamation, IconUsers,
} from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import axiosInstance from 'src/utils/axiosInstance';
import {
  OPSI_KUERI, ambilPerKelas, ambilRingkasan, ambilTren, kunciPerKelas, kunciRingkasan, kunciTren, pesanGalatKueri,
} from 'src/apps/kepala-sekolah/apiKepalaSekolah';
import {
  PESAN_BLOK_GALAT, URL_KEPSEK, keadaanBlok, metaKartu, metaPerluPerhatian, namaPeriode, semesterBelumDiatur, susunPerluPerhatian, susunPmb, susunTren,
} from 'src/apps/kepala-sekolah/aturanKepalaSekolah';
import { useArahkanBilaTerlarang, usePenggunaKepsek } from 'src/apps/kepala-sekolah/usePenggunaKepsek';
import KartuDashboard, { GalatKartu } from 'src/apps/kepala-sekolah/komponen/KartuDashboard';
import KepalaRingkasan from 'src/apps/kepala-sekolah/komponen/KepalaRingkasan';
import IsiKehadiranHariIni from 'src/apps/kepala-sekolah/komponen/IsiKehadiranHariIni';
import DaftarPerluPerhatian from 'src/apps/kepala-sekolah/komponen/DaftarPerluPerhatian';
import GrafikTren from 'src/apps/kepala-sekolah/komponen/GrafikTren';

const HARI_TREN_RINGKASAN = 7;

const PINTASAN = Object.freeze([
  { kunci: 'kehadiran', label: 'Kehadiran Murid', tujuan: URL_KEPSEK.kehadiran, ikon: <IconUsers size={18} aria-hidden="true" /> },
  { kunci: 'perhatian', label: 'Murid Perlu Perhatian', tujuan: URL_KEPSEK.perhatian, ikon: <IconUserExclamation size={18} aria-hidden="true" /> },
  { kunci: 'pmb', label: 'PMB', tujuan: URL_KEPSEK.pmb, ikon: <IconBuildingCommunity size={18} aria-hidden="true" /> },
  { kunci: 'bantuan', label: 'Bantuan dan Sumber Data', tujuan: URL_KEPSEK.bantuan, ikon: <IconHelp size={18} aria-hidden="true" /> },
]);

const Angka = ({ nilai, label }) => (
  <Box>
    <Typography variant="h4" fontWeight={700}>{nilai ?? '-'}</Typography>
    <Typography variant="body2">{label}</Typography>
  </Box>
);

export const RingkasanKepalaSekolah = () => {
  const { userId, jabatan, jabatanKecil, namaSekolah } = usePenggunaKepsek();
  const aktif = Boolean(userId);

  const ringkasan = useQuery({
    queryKey: kunciRingkasan(userId),
    queryFn: ({ signal }) => ambilRingkasan(axiosInstance, signal),
    enabled: aktif,
    ...OPSI_KUERI,
  });
  const tren = useQuery({
    queryKey: kunciTren(userId, HARI_TREN_RINGKASAN),
    queryFn: ({ signal }) => ambilTren(axiosInstance, HARI_TREN_RINGKASAN, signal),
    enabled: aktif,
    ...OPSI_KUERI,
  });
  const perKelas = useQuery({
    queryKey: kunciPerKelas(userId, null),
    queryFn: ({ signal }) => ambilPerKelas(axiosInstance, null, signal),
    enabled: aktif,
    ...OPSI_KUERI,
  });
  useArahkanBilaTerlarang(ringkasan.error, tren.error, perKelas.error);

  const data = ringkasan.data?.data;
  const muat = ringkasan.isLoading;
  const galatRingkasan = pesanGalatKueri(ringkasan);
  const ulangRingkasan = () => ringkasan.refetch();
  const galatBlok = (nama) => (keadaanBlok(data?.[nama]) === 'galat' ? PESAN_BLOK_GALAT : '');
  const kartu = (nama) => ({
    meta: metaKartu(nama, ringkasan.data),
    memuat: muat,
    galat: galatBlok(nama),
    onUlang: ulangRingkasan,
  });

  const butir = susunPerluPerhatian({ ringkasan: data, perKelas: perKelas.data });
  const polaTren = tren.data ? susunTren(tren.data.data) : null;
  const pmb = susunPmb({ data: data?.pmb });

  return (
    <PageContainer title={`Ringkasan ${jabatan}`} description={`Ringkasan sekolah untuk ${jabatanKecil}`}>
      <KepalaRingkasan
        data={data}
        meta={ringkasan.data?.meta}
        memuat={muat}
        onUlang={ulangRingkasan}
        jabatan={jabatan}
        namaSekolah={namaSekolah}
      />

      {galatRingkasan && (
        <Box sx={{ mb: 2 }}><GalatKartu pesan={galatRingkasan} onUlang={ulangRingkasan} /></Box>
      )}

      {!galatRingkasan && (
        <Grid container spacing={2} sx={{ mb: 2 }}>
          <Grid size={{ xs: 12 }}>
            <KartuDashboard judul="Kehadiran murid hari ini" {...kartu('murid')}>
              <IsiKehadiranHariIni murid={data?.murid} hari={data?.hari} />
            </KartuDashboard>
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <KartuDashboard judul="Izin menunggu" {...kartu('izin_menunggu')}>
              <Box sx={{ display: 'flex', gap: 4 }}>
                <Angka nilai={data?.izin_menunggu?.murid} label="Izin murid" />
                <Angka nilai={data?.izin_menunggu?.pegawai} label="Izin pegawai" />
              </Box>
              <Typography variant="body2" sx={{ mt: 1 }}>Keputusan ada di admin sekolah</Typography>
            </KartuDashboard>
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <KartuDashboard judul="Pengaduan BK" {...kartu('bk')}>
              <Angka nilai={data?.bk?.terbuka} label="pengaduan terbuka" />
            </KartuDashboard>
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <KartuDashboard
              judul="PMB"
              {...kartu('pmb')}
              aksi={pmb.aktif ? (
                <Button component={Link} to={URL_KEPSEK.pmb} size="small" endIcon={<IconArrowRight size={16} aria-hidden="true" />}>
                  Lihat PMB
                </Button>
              ) : null}
            >
              {pmb.aktif ? (
                <>
                  <Typography variant="body2" sx={{ mb: 1 }}>{namaPeriode(pmb.periode)}</Typography>
                  <Box sx={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
                    <Angka nilai={pmb.total} label="Pendaftar" />
                    <Angka nilai={pmb.menunggu} label="Menunggu verifikasi" />
                  </Box>
                </>
              ) : (
                <Typography variant="body2">Tidak ada periode PMB aktif</Typography>
              )}
            </KartuDashboard>
          </Grid>
        </Grid>
      )}

      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid size={{ xs: 12, md: 6 }}>
          <KartuDashboard
            judul="Perlu perhatian"
            meta={metaPerluPerhatian({ ringkasan: ringkasan.data, perKelas: perKelas.data })}
            memuat={muat || perKelas.isLoading}
            tinggiMuat={96}
          >
            <DaftarPerluPerhatian butir={butir} />
            {perKelas.isError && (
              <Alert
                severity="warning"
                sx={{ mt: 1.5 }}
                action={<Button color="inherit" size="small" onClick={() => perKelas.refetch()}>Coba lagi</Button>}
              >
                {`Alpa per kelas hari ini: ${pesanGalatKueri(perKelas)}`}
              </Alert>
            )}
          </KartuDashboard>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <KartuDashboard
            judul="Tren kehadiran 7 hari"
            meta={tren.data?.meta}
            memuat={tren.isLoading}
            galat={pesanGalatKueri(tren)}
            onUlang={() => tren.refetch()}
            hasilTersimpan={Boolean(tren.data)}
            tinggiMuat={160}
            aksi={(
              <Button component={Link} to={URL_KEPSEK.kehadiran} size="small" endIcon={<IconArrowRight size={16} aria-hidden="true" />}>
                Rincian
              </Button>
            )}
          >
            {tren.data && semesterBelumDiatur(tren.data.meta) && (
              <Alert severity="info" sx={{ mb: 1.5 }}>Semester aktif belum diatur. Minta admin sekolah mengatur semester.</Alert>
            )}
            {polaTren && !polaTren.adaData && (
              <Typography variant="body2" sx={{ mb: 1.5 }}>
                {polaTren.semuaLibur ? 'Tujuh hari terakhir libur, tanpa data kehadiran.' : 'Belum ada data kehadiran pada tujuh hari terakhir.'}
              </Typography>
            )}
            {/* Rentang tanpa angka tetap menampilkan tanggal dan statusnya (pola libur, bingkai tanpa data, dan tabel). */}
            {polaTren && polaTren.titik.length > 0 && <GrafikTren tren={polaTren} />}
          </KartuDashboard>
        </Grid>
      </Grid>

      <Box component="nav" aria-label={`Pintasan dashboard ${jabatanKecil}`} sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, mb: 2 }}>
        {PINTASAN.map(({ kunci, label, tujuan, ikon }) => (
          <Button
            key={kunci}
            component={Link}
            to={tujuan}
            variant="outlined"
            color="inherit"
            startIcon={ikon}
            sx={{ borderRadius: '8px', borderColor: 'divider', fontWeight: 500 }}
          >
            {label}
          </Button>
        ))}
      </Box>
    </PageContainer>
  );
};

export default RingkasanKepalaSekolah;
