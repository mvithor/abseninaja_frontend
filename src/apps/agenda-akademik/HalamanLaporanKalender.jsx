// Laporan Kalender: pekan efektif, realisasi mengajar, dan kehadiran semester. Satu halaman untuk semua portal; hak tab
// mengikuti rute backend (PERAN). Tab di URL (`?tab=`), hanya tab yang tampil memuat data. Nama guru dan murid tidak pernah
// masuk URL atau penyimpanan peramban.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Alert, Box, Button, MenuItem, Tab, Tabs, Typography,
} from '@mui/material';
import PageContainer from 'src/components/container/PageContainer';
import CustomTextField from 'src/components/forms/theme-elements/CustomTextField';
import axiosInstance from 'src/utils/axiosInstance';
import {
  OPSI_KUERI_LAPORAN_KALENDER, ambilDaftarSemester, kunciSemesterLaporan,
} from './apiLaporanKalender';
import {
  LABEL_TAB, PERAN, TAB, tabAman,
} from './aturanLaporanKalender';
import LaporanPekanEfektif from './LaporanPekanEfektif';
import LaporanRealisasi from './LaporanRealisasi';
import LaporanKehadiran from './LaporanKehadiran';

export const JUDUL_LAPORAN = 'Laporan Kalender';
export const PESAN_HANYA_SEMESTER_AKTIF = 'Menampilkan semester yang sedang aktif.';

const ISI_TAB = {
  [TAB.pekan]: LaporanPekanEfektif,
  [TAB.realisasi]: LaporanRealisasi,
  [TAB.kehadiran]: LaporanKehadiran,
};

const HalamanLaporanKalender = ({ peran }) => {
  const userId = useSelector((state) => state.user?.userId) ?? null;
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const tab = tabAman(peran, new URLSearchParams(search).get('tab'));
  const pilihTab = (_e, nilai) => navigate({ pathname, search: `?tab=${tabAman(peran, nilai)}` }, { replace: true });

  // null = belum dipilih: server memakai semester aktif.
  const [dipilih, setDipilih] = useState(null);
  const adaDaftar = PERAN[peran].semester !== null;
  const semester = useQuery({
    queryKey: kunciSemesterLaporan(userId, peran),
    queryFn: ({ signal }) => ambilDaftarSemester(axiosInstance, peran, signal),
    enabled: Boolean(userId) && adaDaftar,
    ...OPSI_KUERI_LAPORAN_KALENDER,
  });
  const pilihan = semester.data ?? [];
  const nilaiPemilih = dipilih ?? pilihan.find((s) => s.aktif)?.id ?? '';
  const Isi = ISI_TAB[tab];

  return (
    <PageContainer title={JUDUL_LAPORAN} description="Pekan efektif, realisasi mengajar, dan kehadiran satu semester">
      <Box component="header" sx={{ mb: 2.5 }}>
        <Typography component="h1" variant="h4" fontWeight={700}>{JUDUL_LAPORAN}</Typography>
        <Typography variant="body2" color="text.secondary">
          {PERAN[peran].tab.includes(TAB.kehadiran)
            ? 'Pekan efektif, realisasi mengajar, dan kehadiran murid satu semester'
            : 'Pekan efektif dan realisasi mengajar saya'}
        </Typography>
      </Box>

      <Box sx={{ display: 'grid', gap: 2, minWidth: 0 }}>
        {adaDaftar ? (
          <Box sx={{ maxWidth: 320 }}>
            <CustomTextField
              select
              fullWidth
              id="semester-laporan"
              label="Semester"
              value={nilaiPemilih}
              onChange={(e) => setDipilih(e.target.value)}
              disabled={pilihan.length === 0}
              slotProps={{ select: { displayEmpty: true } }}
            >
              {!nilaiPemilih && <MenuItem value="">Pilih semester</MenuItem>}
              {pilihan.map((s) => <MenuItem key={s.id} value={s.id}>{s.aktif ? `${s.label} (aktif)` : s.label}</MenuItem>)}
            </CustomTextField>
          </Box>
        ) : <Typography variant="body2" color="text.secondary">{PESAN_HANYA_SEMESTER_AKTIF}</Typography>}
        {semester.isError && (
          <Alert
            severity="warning"
            action={<Button color="inherit" size="small" onClick={() => semester.refetch()}>Coba lagi</Button>}
          >
            Daftar semester belum dapat dimuat. Laporan memakai semester aktif.
          </Alert>
        )}

        <Tabs
          value={tab}
          onChange={pilihTab}
          variant="scrollable"
          scrollButtons="auto"
          aria-label="Jenis laporan"
          sx={{ borderBottom: '1px solid', borderColor: 'divider' }}
        >
          {PERAN[peran].tab.map((t) => (
            <Tab key={t} value={t} label={LABEL_TAB[t]} id={`tab-laporan-${t}`} aria-controls={`panel-laporan-${t}`} />
          ))}
        </Tabs>

        {/* `key` semester: saringan dalam tab (tingkat, tanggal, kelas, halaman) kembali ke awal saat semester berganti. */}
        {PERAN[peran].tab.map((t) => (
          <Box key={t} role="tabpanel" id={`panel-laporan-${t}`} aria-labelledby={`tab-laporan-${t}`} hidden={t !== tab} sx={{ minWidth: 0 }}>
            {t === tab && <Isi key={dipilih ?? 'aktif'} peran={peran} userId={userId} semesterId={dipilih} />}
          </Box>
        ))}
      </Box>
    </PageContainer>
  );
};

HalamanLaporanKalender.propTypes = { peran: PropTypes.oneOf(Object.keys(PERAN)).isRequired };

export default HalamanLaporanKalender;
