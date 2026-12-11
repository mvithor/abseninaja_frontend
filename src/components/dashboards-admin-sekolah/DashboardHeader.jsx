import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Box, Typography, Button, Chip, useTheme } from '@mui/material';
import { IconQrcode, IconPencil, IconBrandWhatsapp, IconFileDownload } from '@tabler/icons-react';
import ExportLaporanKehadiranDialog from './ExportLaporanKehadiranDialog';
import { useSchoolTimezone, TZ_LABEL } from 'src/hooks/useSchoolTimezone';
import useStatusWhatsapp from 'src/apps/admin-sekolah/whatsApp/useStatusWhatsapp';

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];
const WEEKDAY_SHORT = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

const getSchoolParts = (timezone, date) => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric', month: 'numeric', day: 'numeric',
      weekday: 'short', hour: 'numeric', minute: 'numeric',
      hour12: false,
    }).formatToParts(date).map((p) => [p.type, p.value])
  );
  return {
    dayIndex: WEEKDAY_SHORT[parts.weekday],
    tgl: parseInt(parts.day),
    bln: parseInt(parts.month) - 1,
    thn: parseInt(parts.year),
    hours: parseInt(parts.hour) % 24,
    minutes: parseInt(parts.minute),
  };
};

const DashboardHeader = ({ pendingCount = 0 }) => {
  const theme = useTheme();
  const timezone = useSchoolTimezone();
  const [now, setNow] = useState(new Date());
  const [exportOpen, setExportOpen] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  const { fiturAktif, sesiTerhubung } = useStatusWhatsapp();
  const tampilkanWhatsapp = fiturAktif === true;
  const isWaAktif = sesiTerhubung === true;

  const p = getSchoolParts(timezone, now);
  const hari = HARI[p.dayIndex];
  const tgl = p.tgl;
  const bln = BULAN[p.bln];
  const thn = p.thn;
  const jam = String(p.hours).padStart(2, '0');
  const mnt = String(p.minutes).padStart(2, '0');
  const tzLabel = TZ_LABEL[timezone] || 'WIB';

  const isDark = theme.palette.mode === 'dark';
  const cardBg = isDark ? theme.palette.action.hover : theme.palette.background.paper;

  return (
    <>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 2,
          p: 2,
          mb: 2,
          borderRadius: '10px',
          backgroundColor: cardBg,
          boxShadow: theme.shadows[1],
          border: isDark ? `1px solid ${theme.palette.divider}` : 'none',
        }}
      >
        {/* Info kiri: tanggal, jam, status WhatsApp, izin menunggu */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
          <Typography variant="subtitle1" fontWeight={700} sx={{ color: theme.palette.text.primary }}>
            {hari}, {tgl} {bln} {thn}
          </Typography>

          <Chip label={`${jam}.${mnt} ${tzLabel}`} size="small" color="primary" variant="outlined" />

          {tampilkanWhatsapp && (
            <Chip
              label={isWaAktif ? 'WhatsApp aktif' : 'WhatsApp tidak aktif'}
              size="small"
              icon={<IconBrandWhatsapp size={14} />}
              color={isWaAktif ? 'success' : 'error'}
              variant="outlined"
            />
          )}

          {pendingCount > 0 && (
            <Chip label={`${pendingCount} izin menunggu`} size="small" color="warning" variant="outlined" />
          )}
        </Box>

        {/* Tombol aksi kanan, gaya sama dengan TombolBerkas: unduh laporan | Scan QR-Code | absensi manual | WhatsApp */}
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <Button
            variant="outlined"
            size="small"
            startIcon={<IconFileDownload size={16} />}
            onClick={() => setExportOpen(true)}
          >
            Unduh Laporan Kehadiran
          </Button>

          <Button
            variant="contained"
            size="small"
            startIcon={<IconQrcode size={16} />}
            component={Link}
            to="/dashboard/admin-sekolah/absensi"
          >
            Scan QR-Code
          </Button>

          <Button
            variant="outlined"
            size="small"
            startIcon={<IconPencil size={16} />}
            component={Link}
            to="/dashboard/admin-sekolah/absensi-siswa/tambah"
          >
            Absensi Manual
          </Button>

          {tampilkanWhatsapp && (
            <Button
              variant="outlined"
              size="small"
              color="success"
              startIcon={<IconBrandWhatsapp size={16} />}
              component={Link}
              to="/dashboard/admin-sekolah/whatsapp"
            >
              Login WhatsApp
            </Button>
          )}
        </Box>
      </Box>

      <ExportLaporanKehadiranDialog
        open={exportOpen}
        onClose={() => setExportOpen(false)}
      />
    </>
  );
};

export default DashboardHeader;
