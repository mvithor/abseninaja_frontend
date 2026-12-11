import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Box, Typography, Button, Chip, useTheme } from '@mui/material';
import { useSelector } from 'react-redux';
import { useGlass } from 'src/components/glass/glassContext';
import { masukBertahap, permukaanGlass, permukaanWidget, RADIUS_KACA } from 'src/components/glass/glassGaya';
import { IconQrcode, IconPencil, IconBrandWhatsapp, IconFileDownload, IconCalendar, IconClock } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import ExportLaporanKehadiranDialog from './ExportLaporanKehadiranDialog';
import { useSchoolTimezone, TZ_LABEL } from 'src/hooks/useSchoolTimezone';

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

const fetchWaSession = async () => {
  const res = await axiosInstance.get('/api/v1/admin-sekolah/wa/session');
  return res.data.data;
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

  const { data: waSession = [] } = useQuery({
    queryKey: ['waSession'],
    queryFn: fetchWaSession,
    staleTime: 60000,
  });

  const isWaAktif = Array.isArray(waSession)
    ? waSession.some((s) => s.status === 'connected')
    : false;

  const p = getSchoolParts(timezone, now);
  const hari = HARI[p.dayIndex];
  const tgl = p.tgl;
  const bln = BULAN[p.bln];
  const thn = p.thn;
  const jam = String(p.hours).padStart(2, '0');
  const mnt = String(p.minutes).padStart(2, '0');
  const tzLabel = TZ_LABEL[timezone] || 'WIB';

  const glass = useGlass();
  const user = useSelector((state) => state.user);
  // Chip memakai pasangan palet (light = isi, dark = tinta) supaya terbaca di mode terang maupun gelap.
  const chipNada = (nada) => ({
    bgcolor: `${nada}.light`,
    color: `${nada}.dark`,
    fontWeight: 600,
    fontSize: '0.8125rem',
    '& .MuiChip-icon': { color: 'inherit' },
  });
  const tombol = { textTransform: 'none', fontWeight: 600, borderRadius: '10px' };

  return (
    <>
      {/* Panel kaca kuat: sapaan, waktu sekolah, status WA, dan aksi cepat */}
      <Box
        sx={(t) => ({
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 2,
          p: { xs: 2, md: 3 },
          mb: 3,
          ...(glass ? { borderRadius: RADIUS_KACA, ...permukaanGlass(t, { kuat: true }), ...masukBertahap(0) } : permukaanWidget(t, false)),
        })}
      >
        <Box sx={{ flex: 1, minWidth: 260 }}>
          <Typography variant="h4" component="h1">
            Selamat datang, {user?.name || 'Admin Sekolah'}
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, mt: 1 }}>
            <Typography variant="body2" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, fontWeight: 600, color: theme.palette.text.primary }}>
              <Box component="span" sx={{ display: 'inline-flex', color: 'primary.main' }}>
                <IconCalendar size={16} />
              </Box>
              {hari}, {tgl} {bln} {thn}
            </Typography>
            <Chip size="small" icon={<IconClock size={14} />} label={`${jam}.${mnt} ${tzLabel}`} sx={chipNada('primary')} />
            <Chip
              size="small"
              icon={<IconBrandWhatsapp size={14} />}
              label={isWaAktif ? 'WA Aktif' : 'WA Tidak Aktif'}
              sx={chipNada(isWaAktif ? 'success' : 'error')}
            />
            {pendingCount > 0 && <Chip size="small" label={`${pendingCount} item pending`} sx={chipNada('warning')} />}
          </Box>
        </Box>

        {/* Aksi cepat: Export | Scan QR | Absensi Manual | Blast WA */}
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <Button variant="outlined" size="small" startIcon={<IconFileDownload size={16} />} onClick={() => setExportOpen(true)} sx={tombol}>
            Export Kehadiran
          </Button>
          <Button
            variant="contained"
            size="small"
            startIcon={<IconQrcode size={16} />}
            component={Link}
            to="/dashboard/admin-sekolah/absensi"
            sx={{ ...tombol, background: 'linear-gradient(135deg, #6563E8 0%, #4A48C8 100%)', boxShadow: '0 6px 16px -6px rgba(74,72,200,0.6)' }}
          >
            Scan QR
          </Button>
          <Button variant="outlined" size="small" startIcon={<IconPencil size={16} />} component={Link} to="/dashboard/admin-sekolah/absensi-siswa/tambah" sx={tombol}>
            Absensi Manual
          </Button>
          <Button
            variant="outlined"
            color="success"
            size="small"
            startIcon={<IconBrandWhatsapp size={16} />}
            component={Link}
            to="/dashboard/admin-sekolah/whatsapp"
            sx={{ ...tombol, color: 'success.dark', borderColor: 'success.dark' }}
          >
            Blast WA
          </Button>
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
