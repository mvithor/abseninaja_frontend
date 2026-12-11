import PropTypes from 'prop-types';
import { Alert, Box, CircularProgress } from '@mui/material';
import useStatusWhatsapp from './useStatusWhatsapp';
import { PESAN_RUTE_WHATSAPP_LURING, keputusanRuteWhatsapp } from './statusWhatsapp';

/**
 * Gerbang rute templat WhatsApp yang dibuka lewat URL langsung (A-L2): saat layanan WhatsApp tidak resmi
 * pasti nonaktif, halaman tidak dipasang dan tidak memanggil API-nya.
 */
export default function GerbangWhatsapp({ children }) {
  const evaluasi = useStatusWhatsapp();
  const keputusan = keputusanRuteWhatsapp(evaluasi);
  if (keputusan === 'luring') {
    return <Alert severity="warning" sx={{ m: 3 }}>{PESAN_RUTE_WHATSAPP_LURING}</Alert>;
  }
  if (keputusan === 'tunggu') {
    return <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>;
  }
  if (keputusan === 'tutup') {
    return (
      <Alert severity="info" sx={{ m: 3 }}>
        {evaluasi.pesanNonaktif || 'Layanan WhatsApp tidak resmi sedang dinonaktifkan.'} Halaman templat WhatsApp tidak tersedia.
      </Alert>
    );
  }
  return children;
}

GerbangWhatsapp.propTypes = { children: PropTypes.node };
