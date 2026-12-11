import { Link } from 'react-router-dom';
import { Box, Typography, CircularProgress, useTheme } from '@mui/material';
import { useGlass } from 'src/components/glass/glassContext';
import { masukBertahap, permukaanKacaRingan, permukaanWidget } from 'src/components/glass/glassGaya';
import { IconArrowRight } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';

const fetchStats = async () => {
  const res = await axiosInstance.get('/api/v1/admin-sekolah/absensi/statistik', {
    params: { noCache: 1 },
  });
  return res.data.data;
};

const fetchJumlahSiswa = async () => {
  const res = await axiosInstance.get('/api/v1/admin-sekolah/statistik/siswa');
  return res.data.data;
};

// Tile statistik: panel kaca ringan (tanpa blur) yang bisa diklik menuju halaman absensi.
// Warna hanya penanda tambahan; label selalu tertulis.
const StatItem = ({ label, value, sub, color, persen, tunda }) => (
  <Box
    component={Link}
    to="/dashboard/admin-sekolah/absensi-siswa"
    aria-label={`${label}: ${value}. Buka halaman absensi`}
    sx={(theme) => ({
      display: 'block',
      p: 1.75,
      borderRadius: '16px',
      textDecoration: 'none',
      color: 'inherit',
      position: 'relative',
      overflow: 'hidden',
      ...permukaanKacaRingan(theme),
      transition: 'transform .18s ease, box-shadow .18s ease',
      '&::before': { content: '""', position: 'absolute', left: 0, top: 12, bottom: 12, width: 4, borderRadius: '0 4px 4px 0', backgroundColor: color },
      '&:hover': { transform: 'translateY(-2px)', boxShadow: `0 10px 22px -12px ${color}` },
      '&:focus-visible': { outline: `3px solid ${color}`, outlineOffset: 2 },
      ...masukBertahap(tunda),
    })}
  >
    <Typography variant="h3" fontWeight={700} sx={{ color, lineHeight: 1.1 }}>
      {value}
    </Typography>
    <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5, fontWeight: 600 }}>
      {label}
    </Typography>
    {persen != null && (
      <Box sx={(theme) => ({ mt: 1, height: 6, borderRadius: 3, bgcolor: theme.custom.track, overflow: 'hidden' })}>
        <Box sx={{ width: `${Math.min(100, persen)}%`, height: '100%', borderRadius: 3, bgcolor: color, transition: 'width .6s ease' }} />
      </Box>
    )}
    {sub && (
      <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary', mt: 0.5 }}>
        {sub}
      </Typography>
    )}
  </Box>
);

const RingkasanKehadiran = () => {
  const theme = useTheme();
  const glass = useGlass();

  const { data: stats, isLoading } = useQuery({
    queryKey: ['absensiStatistik'],
    queryFn: fetchStats,
    staleTime: 30000,
  });

  const { data: totalSiswa } = useQuery({
    queryKey: ['jumlahSiswa'],
    queryFn: fetchJumlahSiswa,
    staleTime: 300000,
  });

  const hadir = Number(stats?.Hadir ?? 0);
  const tanpaKeterangan = Number(stats?.['Tanpa Keterangan'] ?? 0);
  const izin = Number(stats?.Izin ?? 0);
  const sakit = Number(stats?.Sakit ?? 0);
  const terlambat = Number(stats?.Terlambat ?? 0);
  const total = Number(totalSiswa ?? 0);
  const persen = total > 0 ? ((hadir / total) * 100).toFixed(1) : null;

  return (
    <Box
      sx={{
        p: 2,
        mb: 2,
        ...permukaanWidget(theme, glass),
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
        <Typography variant="overline" fontWeight={700} sx={{ color: 'text.secondary', letterSpacing: 1 }}>
          RINGKASAN KEHADIRAN HARI INI
        </Typography>
        <Box
          component={Link}
          to="/dashboard/admin-sekolah/absensi-siswa"
          sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: 'primary.main', textDecoration: 'none', fontSize: '0.8rem', fontWeight: 600 }}
        >
          <IconArrowRight size={14} />
          HALAMAN ABSENSI
        </Box>
      </Box>

      {isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
          <CircularProgress size={24} />
        </Box>
      ) : (
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(3, 1fr)', md: 'repeat(5, 1fr)' } }}>
          <StatItem
            label="Hadir masuk"
            value={hadir}
            sub={persen ? `${persen}% siswa aktif` : undefined}
            persen={persen != null ? Number(persen) : null}
            color="#059669"
            tunda={80}
          />
          <StatItem
            tunda={140}
            label="Tanpa keterangan"
            value={tanpaKeterangan}
            color="#DC2626"
          />
          <StatItem
            tunda={200}
            label="Izin terkonfirmasi"
            value={izin}
            color="#2563EB"
          />
          <StatItem
            tunda={260}
            label="Sakit terkonfirmasi"
            value={sakit}
            color="#D97706"
          />
          <StatItem
            tunda={320}
            label="Terlambat"
            value={terlambat}
            color="#7C3AED"
          />
        </Box>
      )}
    </Box>
  );
};

export default RingkasanKehadiran;
