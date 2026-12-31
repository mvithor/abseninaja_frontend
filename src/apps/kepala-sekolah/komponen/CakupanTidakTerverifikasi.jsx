import PropTypes from 'prop-types';
import { Box, Typography } from '@mui/material';
import { IconInfoCircle } from '@tabler/icons-react';
import { JUDUL_CAKUPAN, PESAN_PEMBUNGKUS_CAKUPAN } from '../aturanKinerjaGuru';

/**
 * Cakupan yang tidak dapat diverifikasi (`meta.cakupan_tidak_terverifikasi`), di bawah tabel tab yang memuatnya.
 * `baris` adalah keluaran `susunCakupan`: hanya alasan berjumlah lebih dari nol, teks baku Indonesia, tanpa kode
 * mentah, tanpa nama guru atau murid. Tanpa baris, tidak ada yang tampil.
 */
const CakupanTidakTerverifikasi = ({ baris }) => {
  if (!Array.isArray(baris) || baris.length === 0) return null;
  return (
    <Box
      component="section"
      aria-label={JUDUL_CAKUPAN}
      sx={{
        mt: 2, p: 1.5, border: '1px solid', borderColor: 'divider', borderRadius: '8px', bgcolor: 'background.default',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.5 }}>
        <IconInfoCircle size={18} stroke={1.5} aria-hidden="true" />
        <Typography component="h3" variant="subtitle2" fontWeight={600}>{JUDUL_CAKUPAN}</Typography>
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 0.75 }}>{PESAN_PEMBUNGKUS_CAKUPAN}</Typography>
      <Box component="ul" sx={{ m: 0, pl: 2.5, display: 'grid', gap: 0.5 }}>
        {baris.map((b) => (
          <Typography key={b.kunci} component="li" variant="body2">{b.teks}</Typography>
        ))}
      </Box>
    </Box>
  );
};

CakupanTidakTerverifikasi.propTypes = {
  baris: PropTypes.arrayOf(PropTypes.shape({ kunci: PropTypes.string, teks: PropTypes.string })),
};

export default CakupanTidakTerverifikasi;
