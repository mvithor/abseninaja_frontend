import { Box, Typography, IconButton } from '@mui/material';
import { IconX, IconAlertTriangle } from '@tabler/icons-react';
import { useState } from 'react';
import { useGlass } from 'src/components/glass/glassContext';
import { masukBertahap, permukaanGlass, RADIUS_KACA } from 'src/components/glass/glassGaya';

const AlertBanner = ({ perizinanSiswaCount = 0, perizinanPegawaiCount = 0, mapelBelumDiisiCount = 0 }) => {
  const [dismissed, setDismissed] = useState(false);
  const glass = useGlass();

  const total = perizinanSiswaCount + perizinanPegawaiCount + mapelBelumDiisiCount;
  if (dismissed || total === 0) return null;

  const parts = [];
  if (perizinanSiswaCount > 0) parts.push(`${perizinanSiswaCount} perizinan siswa`);
  if (perizinanPegawaiCount > 0) parts.push(`${perizinanPegawaiCount} perizinan pegawai`);
  if (mapelBelumDiisiCount > 0) parts.push(`${mapelBelumDiisiCount} sesi mapel belum diisi (jam sudah lewat)`);

  return (
    <Box
      role="status"
      sx={(theme) => ({
        display: 'flex',
        alignItems: 'center',
        gap: 1.5,
        px: 2,
        py: 1.25,
        mb: 2,
        ...(glass
          ? { borderRadius: RADIUS_KACA, ...permukaanGlass(theme, { kuat: true }), ...masukBertahap(0) }
          : { borderRadius: '8px', backgroundColor: theme.palette.warning.light, border: `1px solid ${theme.palette.warning.main}` }),
      })}
    >
      {/* Penanda peringatan: ikon dalam kotak bergradien hangat, bukan warna latar saja */}
      <Box
        aria-hidden
        sx={{
          width: 36,
          height: 36,
          flexShrink: 0,
          borderRadius: '12px',
          display: 'grid',
          placeItems: 'center',
          color: '#fff',
          background: 'linear-gradient(135deg, #E67700 0%, #D9480F 100%)',
          boxShadow: '0 6px 14px -6px rgba(217,72,15,0.6)',
        }}
      >
        <IconAlertTriangle size={20} />
      </Box>
      <Typography variant="body2" sx={{ flex: 1, color: 'text.primary' }}>
        <Box component="strong" sx={{ color: 'warning.dark' }}>
          {total} item butuh tindakan hari ini
        </Box>
        {' — '}
        {parts.join(' · ')}
      </Typography>
      <IconButton size="small" aria-label="Tutup peringatan" onClick={() => setDismissed(true)} sx={{ color: 'text.secondary' }}>
        <IconX size={18} />
      </IconButton>
    </Box>
  );
};

export default AlertBanner;
