import PropTypes from 'prop-types';
import {
  Alert, Box, Button, Typography,
} from '@mui/material';
import { Peringatan } from './IsiPratinjau';
import { GALAT_BUKA_WORD, KALIMAT_PERIKSA_DOKUMEN } from './perangkat';

/**
 * Di dekat Terapkan dan di atas centang pernyataan, pada setiap pratinjau yang menampilkan isi (28.4): peringatan
 * tentang tulisan yang tidak ditampilkan, kalimat tetap, dan jalan membuka Word aslinya. Tombol ini bukan syarat layar: galatnya hanya di sini
 * dan tidak mengunci Terapkan.
 */
export default function DokumenAsli({
  teksLain, bisaDibuka, mengunduh, galat, onBuka,
}) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 1 }}>
      {teksLain.map((p) => <Peringatan key={p.kunci} p={p} />)}
      <Typography sx={{ fontSize: 14, lineHeight: 1.5, fontWeight: 600, overflowWrap: 'anywhere' }}>{KALIMAT_PERIKSA_DOKUMEN}</Typography>
      {bisaDibuka && (
        // `aria-disabled`, bukan `disabled`: fokus papan ketik tetap di tombol selagi mengunduh; klik ganda ditahan pemanggil.
        <Button
          variant="outlined"
          onClick={onBuka}
          aria-disabled={mengunduh}
          aria-busy={mengunduh}
          sx={{ minHeight: 40, textTransform: 'none', ...(mengunduh && { opacity: 0.6 }) }}
        >
          {mengunduh ? 'Mengunduh dokumen' : 'Buka dokumen Word asli'}
        </Button>
      )}
      {galat && <Alert severity="warning" sx={{ '& .MuiAlert-message': { minWidth: 0, overflowWrap: 'anywhere' } }}>{GALAT_BUKA_WORD}</Alert>}
    </Box>
  );
}

DokumenAsli.propTypes = {
  teksLain: PropTypes.array.isRequired,
  bisaDibuka: PropTypes.bool.isRequired,
  mengunduh: PropTypes.bool.isRequired,
  galat: PropTypes.bool.isRequired,
  onBuka: PropTypes.func.isRequired,
};
