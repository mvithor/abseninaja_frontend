// Laporan Kalender: pekan efektif, realisasi mengajar, dan kehadiran semester. Satu halaman untuk semua portal; hak tab
// mengikuti rute backend (PERAN). Tab di URL (`?tab=`), hanya tab yang tampil memuat data. Nama guru dan murid tidak pernah
// masuk URL atau penyimpanan peramban.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Alert, Box, Button, MenuItem, Skeleton, Tab, Tabs, Typography,
} from '@mui/material';
import PageContainer from 'src/components/container/PageContainer';
import CustomTextField from 'src/components/forms/theme-elements/CustomTextField';
import axiosInstance from 'src/utils/axiosInstance';
import { useArahkanBilaTerlarang } from '../kepala-sekolah/usePenggunaKepsek';
import {
  OPSI_KUERI_LAPORAN_KALENDER, ambilDaftarSemester, ambilDaftarTingkat, ambilKehadiran, kunciKehadiran, kunciSemesterLaporan,
  kunciTingkatLaporan,
} from './apiLaporanKalender';
import {
  LABEL_TAB, PERAN, TAB, tabAman, tabPeran,
} from './aturanLaporanKalender';
import LaporanPekanEfektif from './LaporanPekanEfektif';
import LaporanRealisasi from './LaporanRealisasi';
import LaporanKehadiran from './LaporanKehadiran';

export const JUDUL_LAPORAN = 'Laporan Kalender';
export const PESAN_CEK_WALI_GAGAL = 'Belum dapat memeriksa apakah ada kelas wali, jadi tab kehadiran belum ditampilkan.';

const ISI_TAB = {
  [TAB.pekan]: LaporanPekanEfektif,
  [TAB.realisasi]: LaporanRealisasi,
  [TAB.kehadiran]: LaporanKehadiran,
};

/** Galat daftar pemilih yang perlu diberitahukan: penolakan akses tidak (galat laporan sudah menjelaskannya). */
const perluDiberitahu = (kueri) => kueri.isError && kueri.error?.info?.jenis !== 'akses_ditolak';

const Peringatan = ({ teks, onUlang }) => (
  <Alert severity="warning" action={<Button color="inherit" size="small" onClick={onUlang}>Coba lagi</Button>}>{teks}</Alert>
);

Peringatan.propTypes = { teks: PropTypes.string.isRequired, onUlang: PropTypes.func.isRequired };

const HalamanLaporanKalender = ({ peran }) => {
  const userId = useSelector((state) => state.user?.userId) ?? null;
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const tabUrl = new URLSearchParams(search).get('tab');

  // null = belum dipilih: server memakai semester aktif.
  const [dipilih, setDipilih] = useState(null);
  const [tingkatPilihan, setTingkatPilihan] = useState('');
  const tingkatId = tingkatPilihan === '' ? null : tingkatPilihan;
  const semester = useQuery({
    queryKey: kunciSemesterLaporan(userId, peran),
    queryFn: ({ signal }) => ambilDaftarSemester(axiosInstance, peran, signal),
    enabled: Boolean(userId),
    ...OPSI_KUERI_LAPORAN_KALENDER,
  });
  const tingkat = useQuery({
    queryKey: kunciTingkatLaporan(userId, peran),
    queryFn: ({ signal }) => ambilDaftarTingkat(axiosInstance, peran, signal),
    enabled: Boolean(userId),
    ...OPSI_KUERI_LAPORAN_KALENDER,
  });

  // Wali kelas diputuskan server: tab kehadiran guru hanya ada bila rute kehadiran wali menjawab untuk semester itu. Kuncinya
  // sama dengan kueri rekap di dalam tab, jadi tidak ada permintaan ganda.
  const periksaWali = PERAN[peran].tabWali === true;
  const pilihanWali = { semesterId: dipilih, rincian: 'kelas' };
  const cekWali = useQuery({
    queryKey: kunciKehadiran(userId, peran, pilihanWali),
    queryFn: ({ signal }) => ambilKehadiran(axiosInstance, peran, pilihanWali, signal),
    enabled: Boolean(userId) && periksaWali,
    placeholderData: (lama, kueriLama) => (kueriLama?.queryKey[1] === userId ? lama : undefined),
    ...OPSI_KUERI_LAPORAN_KALENDER,
  });
  const jenisGalatWali = cekWali.isError ? cekWali.error?.info?.jenis : null;
  const bukanWali = jenisGalatWali === 'bukan_wali' || jenisGalatWali === 'akses_ditolak';
  const wali = periksaWali && Boolean(cekWali.data) && !bukanWali;
  const cekWaliGagal = periksaWali && cekWali.isError && !wali && !bukanWali && jenisGalatWali !== 'belum_tersedia';
  // Tautan ke tab kehadiran: tunggu jawaban server dulu, jangan memuat tab lain sebagai gantinya.
  const menunggu = periksaWali && tabUrl === TAB.kehadiran && !cekWali.data && !cekWali.isError;

  const tabs = tabPeran(peran, wali);
  const tab = menunggu ? null : tabAman(tabUrl, tabs);
  const pilihTab = (_e, nilai) => navigate({ pathname, search: `?tab=${tabAman(nilai, tabs)}` }, { replace: true });

  const terlarang = peran === 'guru' ? [] : [semester.error, tingkat.error];
  useArahkanBilaTerlarang(...terlarang);

  const namaTingkat = (tingkat.data ?? []).find((t) => t.id === tingkatId)?.nama;
  const pilihanSemester = semester.data ?? [];
  const nilaiPemilih = dipilih ?? pilihanSemester.find((s) => s.aktif)?.id ?? '';
  // Kehadiran wali kelas tidak disaring tingkat.
  const pakaiTingkat = !(periksaWali && tab === TAB.kehadiran);

  return (
    <PageContainer title={JUDUL_LAPORAN} description="Pekan efektif, realisasi mengajar, dan kehadiran satu semester">
      <Box component="header" sx={{ mb: 2.5 }}>
        <Typography component="h1" variant="h4" fontWeight={700}>{JUDUL_LAPORAN}</Typography>
        <Typography variant="body2" color="text.secondary">
          {periksaWali
            ? `Pekan efektif dan realisasi mengajar saya${wali ? ', serta kehadiran kelas wali' : ''}`
            : 'Pekan efektif, realisasi mengajar, dan kehadiran murid satu semester'}
        </Typography>
      </Box>

      <Box sx={{ display: 'grid', gap: 2, minWidth: 0 }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
          <Box sx={{ width: { xs: '100%', sm: 320 } }}>
            <CustomTextField
              select
              fullWidth
              id="semester-laporan"
              label="Semester"
              value={nilaiPemilih}
              onChange={(e) => setDipilih(e.target.value)}
              disabled={pilihanSemester.length === 0}
              slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
            >
              {!nilaiPemilih && <MenuItem value="">Pilih semester</MenuItem>}
              {pilihanSemester.map((s) => <MenuItem key={s.id} value={s.id}>{s.aktif ? `${s.label} (aktif)` : s.label}</MenuItem>)}
            </CustomTextField>
          </Box>
          {pakaiTingkat && (
            <Box sx={{ width: { xs: '100%', sm: 220 } }}>
              <CustomTextField
                select
                fullWidth
                id="tingkat-laporan"
                label="Tingkat"
                value={tingkatPilihan}
                onChange={(e) => setTingkatPilihan(e.target.value)}
                slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
              >
                <MenuItem value="">Semua tingkat</MenuItem>
                {(tingkat.data ?? []).map((t) => <MenuItem key={t.id} value={t.id}>{t.nama}</MenuItem>)}
              </CustomTextField>
            </Box>
          )}
        </Box>
        {perluDiberitahu(semester) && (
          <Peringatan teks="Daftar semester belum dapat dimuat. Laporan memakai semester aktif." onUlang={() => semester.refetch()} />
        )}
        {pakaiTingkat && perluDiberitahu(tingkat) && (
          <Peringatan teks="Daftar tingkat belum dapat dimuat." onUlang={() => tingkat.refetch()} />
        )}
        {cekWaliGagal && <Peringatan teks={PESAN_CEK_WALI_GAGAL} onUlang={() => cekWali.refetch()} />}

        <Tabs
          value={tab ?? false}
          onChange={pilihTab}
          variant="scrollable"
          scrollButtons="auto"
          aria-label="Jenis laporan"
          sx={{ borderBottom: '1px solid', borderColor: 'divider' }}
        >
          {tabs.map((t) => (
            <Tab key={t} value={t} label={LABEL_TAB[t]} id={`tab-laporan-${t}`} aria-controls={`panel-laporan-${t}`} />
          ))}
        </Tabs>
        {menunggu && <Skeleton variant="rounded" height={160} aria-label="Memuat laporan" />}

        {/* `key` semester: saringan dalam tab (tanggal, kelas, halaman) kembali ke awal saat semester berganti. */}
        {tabs.map((t) => {
          const Isi = ISI_TAB[t];
          return (
            <Box key={t} role="tabpanel" id={`panel-laporan-${t}`} aria-labelledby={`tab-laporan-${t}`} hidden={t !== tab} sx={{ minWidth: 0 }}>
              {t === tab && (
                <Isi key={dipilih ?? 'aktif'} peran={peran} userId={userId} semesterId={dipilih} tingkatId={tingkatId} namaTingkat={namaTingkat} />
              )}
            </Box>
          );
        })}
      </Box>
    </PageContainer>
  );
};

HalamanLaporanKalender.propTypes = { peran: PropTypes.oneOf(Object.keys(PERAN)).isRequired };

export default HalamanLaporanKalender;
