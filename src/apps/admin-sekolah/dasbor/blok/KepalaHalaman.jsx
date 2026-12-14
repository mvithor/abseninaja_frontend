// Blok 1 (hal 7): tanggal sebagai judul, satu baris statistik sekolah, tiga tombol.
import { useState } from 'react';
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Box, Button, Typography } from '@mui/material';
import { IconFileDownload, IconPencil, IconQrcode } from '@tabler/icons-react';
import axiosInstance from 'src/utils/axiosInstance';
import ExportLaporanKehadiranDialog from 'src/components/dashboards-admin-sekolah/ExportLaporanKehadiranDialog';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { pilihNamaSekolah } from 'src/utils/sekolahSesi';
import { judulTanggal, jamBerzona } from '../aturan/waktu.js';
import { adalahBelumTersedia, formatAngka, angkaAtauNull } from '../sumber/muat.js';
import { kueriKehadiran, kueriRingkasan, useHariSekolah } from '../kueri.js';
import { PONSEL, usePonsel } from '../umum/layar.js';

const jumlah = (jenis) => ({
  queryKey: [`jumlah${jenis.charAt(0).toUpperCase()}${jenis.slice(1)}`],
  queryFn: async () => (await axiosInstance.get(`/api/v1/admin-sekolah/statistik/${jenis}`)).data.data,
  staleTime: 300_000,
});

const gayaTombol = {
  minHeight: 44, px: 2, whiteSpace: 'nowrap',
  [PONSEL]: { minHeight: 40, fontSize: '0.78125rem', px: 1, '& .MuiButton-startIcon svg': { width: 16, height: 16 } },
};
const netral = (t) => ({
  ...gayaTombol,
  color: t.admin.warna.tinta900,
  border: `1px solid ${t.admin.warna.garis}`,
  bgcolor: t.admin.warna.kertas,
  '&:hover': { bgcolor: t.admin.warna.kabut, borderColor: t.admin.warna.garisKontrol, color: t.admin.warna.tinta900 },
  '&:active': { bgcolor: t.admin.warna.tekan },
});

const KepalaHalaman = () => {
  const zona = useSchoolTimezone();
  const hariIni = useHariSekolah();
  const ponsel = usePonsel();
  const namaSekolah = useSelector(pilihNamaSekolah);
  const [eksporBuka, setEksporBuka] = useState(false);
  const { data: murid } = useQuery(jumlah('siswa'));
  const { data: kelas } = useQuery(jumlah('kelas'));
  const { data: guru } = useQuery(jumlah('guru'));
  const ringkasan = useQuery(kueriRingkasan(hariIni));
  const kehadiran = useQuery(kueriKehadiran(hariIni));

  const dihitung = !adalahBelumTersedia(ringkasan.data) && ringkasan.data?.tanggal === hariIni && ringkasan.data.dihitungPada;
  // Jawaban tanggal lain ditahan kartunya, jadi waktunya juga tidak dipakai.
  const kehadiranSah = !kehadiran.data?.tanggal || kehadiran.data.tanggal === hariIni;
  const diperbarui = jamBerzona(zona, dihitung || (kehadiranSah && kehadiran.dataUpdatedAt ? kehadiran.dataUpdatedAt : null));
  const angka = (nilai, satuan) => (angkaAtauNull(nilai) === null ? '' : `${formatAngka(Number(nilai))} ${satuan}`);
  const baris = [
    namaSekolah,
    angka(murid, 'murid'),
    angka(kelas, 'kelas'),
    angka(guru, 'guru'),
    diperbarui && `Diperbarui ${diperbarui}`,
  ].filter(Boolean).join(' · ');

  // Urutan DOM = urutan tampil (ponsel: Scan paling atas), jadi urutan Tab mengikuti urutan baca.
  const unduh = (
    <Button key="unduh" sx={netral} startIcon={<IconFileDownload size={18} stroke={1.6} />} onClick={() => setEksporBuka(true)}>
      {ponsel ? 'Unduh Laporan' : 'Unduh Laporan Kehadiran'}
    </Button>
  );
  const manual = (
    <Button
      key="manual"
      sx={netral}
      component={Link}
      to="/dashboard/admin-sekolah/absensi-siswa/tambah"
      startIcon={<IconPencil size={18} stroke={1.6} />}
    >
      Absensi Manual
    </Button>
  );
  const scan = (
    <Button
      key="scan"
      component={Link}
      to="/dashboard/admin-sekolah/absensi"
      startIcon={<IconQrcode size={18} stroke={1.6} />}
      sx={(t) => ({
        ...gayaTombol,
        [PONSEL]: { ...gayaTombol[PONSEL], gridColumn: '1 / -1' },
        color: t.admin.merek[50],
        background: t.admin.gradasiMerek,
        '&:hover': { color: t.admin.merek[50], background: t.admin.gradasiMerekHover },
        '&:active': { background: t.admin.merek[800] },
      })}
    >
      Scan QR-Code
    </Button>
  );

  return (
    <Box
      component="header"
      sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 2 }}
    >
      <Box sx={{ minWidth: 0, flex: '1 1 280px' }}>
        <Typography variant="h2" component="h1">{judulTanggal(hariIni)}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{baris}</Typography>
      </Box>
      <Box
        sx={{
          display: 'flex', flexWrap: 'wrap', gap: 1.5,
          [PONSEL]: { display: 'grid', gridTemplateColumns: '1fr 1fr', width: '100%', gap: 1 },
        }}
      >
        {ponsel ? [scan, unduh, manual] : [unduh, manual, scan]}
      </Box>
      {eksporBuka && <ExportLaporanKehadiranDialog open onClose={() => setEksporBuka(false)} />}
    </Box>
  );
};

export default KepalaHalaman;
