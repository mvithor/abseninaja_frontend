// Blok 1 (hal 7): tanggal sebagai judul, satu baris statistik sekolah, tiga tombol.
import { useState } from 'react';
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import { Box, Button, Tooltip, Typography } from '@mui/material';
import { IconCalendar, IconFileDownload, IconPencil, IconQrcode } from '@tabler/icons-react';
import ExportLaporanKehadiranDialog from 'src/components/dashboards-admin-sekolah/ExportLaporanKehadiranDialog';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { pilihNamaSekolah } from 'src/utils/sekolahSesi';
import { judulTanggal, jamBerzona } from '../aturan/waktu.js';
import { adalahBelumTersedia, formatAngka, angkaAtauNull } from '../sumber/muat.js';
import { akhirBarisKepala } from '../aturan/keadaan.js';
import { jumlahSekolah as jumlah, kueriKehadiran, kueriRingkasan, useHariSekolah } from '../kueri.js';
import useKeadaan from '../useKeadaan.js';
import useTujuanLangkah from '../useTujuanLangkah.js';
import { PONSEL, usePonsel } from '../umum/layar.js';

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
const gayaUtama = (t) => ({
  ...gayaTombol,
  [PONSEL]: { ...gayaTombol[PONSEL], gridColumn: '1 / -1' },
  color: t.admin.merek[50],
  background: t.admin.gradasiMerek,
  '&:hover': { color: t.admin.merek[50], background: t.admin.gradasiMerekHover },
  '&:active': { background: t.admin.merek[800] },
});

/** Tombol yang belum bisa dipakai tetap dapat difokuskan, supaya alasannya terbaca. */
const Belum = ({ alasan, ikon, children }) => (
  <Tooltip title={alasan} describeChild>
    <Button
      aria-disabled="true"
      startIcon={ikon}
      sx={(t) => ({
        ...netral(t), opacity: 0.55, cursor: 'not-allowed',
        '&:hover': { bgcolor: t.admin.warna.kertas, borderColor: t.admin.warna.garis, color: t.admin.warna.tinta900 },
      })}
    >
      {children}
    </Button>
  </Tooltip>
);
Belum.propTypes = { alasan: PropTypes.string.isRequired, ikon: PropTypes.node.isRequired, children: PropTypes.node.isRequired };

const ALASAN_TANPA_MURID = 'Tersedia setelah ada data murid';
const ALASAN_TANPA_ABSENSI = 'Tersedia setelah ada absensi';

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
  const keadaan = useKeadaan();
  const { buka, sibuk } = useTujuanLangkah();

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
    akhirBarisKepala(keadaan) ?? (diperbarui && `Diperbarui ${diperbarui}`),
  ].filter(Boolean).join(' · ');

  // Urutan DOM = urutan tampil (ponsel: Scan paling atas), jadi urutan Tab mengikuti urutan baca.
  const alasanUnduh = keadaan.baru ? ALASAN_TANPA_MURID : keadaan.awal ? ALASAN_TANPA_ABSENSI : null;
  const labelUnduh = ponsel ? 'Unduh Laporan' : 'Unduh Laporan Kehadiran';
  const unduh = alasanUnduh ? (
    <Belum key="unduh" alasan={alasanUnduh} ikon={<IconFileDownload size={18} stroke={1.6} />}>{labelUnduh}</Belum>
  ) : (
    <Button key="unduh" sx={netral} startIcon={<IconFileDownload size={18} stroke={1.6} />} onClick={() => setEksporBuka(true)}>
      {labelUnduh}
    </Button>
  );
  const manual = keadaan.baru ? (
    <Belum key="manual" alasan={ALASAN_TANPA_MURID} ikon={<IconPencil size={18} stroke={1.6} />}>Absensi Manual</Belum>
  ) : (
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
  const utama = (
    <Button
      key="utama"
      {...(keadaan.perluTahunAjaran
        ? { onClick: () => buka(2), disabled: sibuk, startIcon: <IconCalendar size={18} stroke={1.6} /> }
        : { component: Link, to: '/dashboard/admin-sekolah/absensi', startIcon: <IconQrcode size={18} stroke={1.6} /> })}
      sx={gayaUtama}
    >
      {keadaan.perluTahunAjaran ? 'Atur Tahun Ajaran' : 'Scan QR-Code'}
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
        {ponsel ? [utama, unduh, manual] : [unduh, manual, utama]}
      </Box>
      {eksporBuka && <ExportLaporanKehadiranDialog open onClose={() => setEksporBuka(false)} />}
    </Box>
  );
};

export default KepalaHalaman;
