import PropTypes from 'prop-types';
import { Box, Button, Typography } from '@mui/material';
import { IconEdit, IconHistory } from '@tabler/icons-react';
import ChipStatusPresensi from '../ChipStatusPresensi';
import { barisTampilan } from '../aturanPresensi';
import { KOLOM_REKAP } from './kolomRekap';


const Sel = ({ label, nilai }) => (
  <Box sx={{ minWidth: 0 }}>
    <Typography variant="caption" color="text.secondary" sx={{ display: { xs: 'block', md: 'none' } }}>{label}</Typography>
    <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{nilai ?? '-'}</Typography>
  </Box>
);
Sel.propTypes = { label: PropTypes.string, nilai: PropTypes.node };

export const KepalaKolomRekap = () => (
  <Box
    aria-hidden="true"
    sx={{
      display: { xs: 'none', md: 'grid' }, gridTemplateColumns: KOLOM_REKAP, columnGap: 2, px: 2, py: 1,
      color: 'text.secondary', typography: 'caption', fontWeight: 600,
    }}
  >
    <span>Nama</span><span>Status</span><span>Masuk</span><span>Pulang</span><span>Terlambat</span><span>Lokasi dan tanda</span><span />
  </Box>
);

const BarisRekap = ({ baris, zona, onRiwayat, onKoreksi }) => {
  const t = barisTampilan(baris, zona);
  const keterangan = [t.lokasi, ...t.tanda].filter(Boolean).join(' | ');
  return (
    <Box
      component="li"
      sx={{
        display: 'grid', gridTemplateColumns: KOLOM_REKAP, columnGap: 2, rowGap: 1, alignItems: 'center',
        border: '1px solid', borderColor: 'grey.300', borderRadius: '8px', p: 2, bgcolor: 'background.paper',
      }}
    >
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{baris.nama}</Typography>
        <Typography variant="caption" color="text.secondary">{baris.kategori}</Typography>
      </Box>
      <Box sx={{ display: 'flex', gap: 0.75, alignItems: 'center', flexWrap: 'wrap' }}>
        <ChipStatusPresensi status={t.status} />
        {t.dikoreksi && (
          <Box
            component="span"
            sx={{
              fontSize: '0.75rem', fontWeight: 600, border: '1px solid', borderColor: 'info.main', bgcolor: 'info.light',
              borderRadius: '8px', px: 1, minHeight: 24, display: 'inline-flex', alignItems: 'center',
            }}
          >
            Dikoreksi
          </Box>
        )}
      </Box>
      <Sel label="Masuk" nilai={t.masuk} />
      <Sel label="Pulang" nilai={t.pulang} />
      <Sel label="Terlambat" nilai={t.terlambat} />
      <Sel label="Lokasi dan tanda" nilai={keterangan || null} />
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        <Button
          size="small"
          variant="outlined"
          onClick={(e) => onRiwayat(baris, e.currentTarget)}
          startIcon={<IconHistory size={16} aria-hidden="true" />}
          sx={{ minHeight: 44 }}
          aria-label={`Riwayat ${baris.nama}`}
        >
          Riwayat
        </Button>
        <Button
          size="small"
          variant="outlined"
          onClick={(e) => onKoreksi(baris, e.currentTarget)}
          startIcon={<IconEdit size={16} aria-hidden="true" />}
          sx={{ minHeight: 44 }}
          aria-label={`Koreksi ${baris.nama}`}
        >
          Koreksi
        </Button>
      </Box>
    </Box>
  );
};

BarisRekap.propTypes = {
  baris: PropTypes.object.isRequired,
  zona: PropTypes.string.isRequired,
  onRiwayat: PropTypes.func.isRequired,
  onKoreksi: PropTypes.func.isRequired,
};

export default BarisRekap;
