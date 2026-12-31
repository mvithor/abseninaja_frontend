import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { Box, Button, CircularProgress, Typography } from '@mui/material';
import { IconDownload } from '@tabler/icons-react';
import { usePdfObjectUrl } from './usePdfObjectUrl';
import { KODE_BUKAN_PDF } from './berkasPdf';
import { pesanGalatFile, unduhFile } from './perangkatAjarApi';

// Area tampilan PDF (tanpa dialog). Dipakai PdfPreviewDialog dan halaman validasi Waka.
// `tampilan`: parameter penampil PDF bawaan browser di fragmen URL, mis. "view=FitH&navpanes=0"
// (pas selebar area, tanpa panel thumbnail). Browser yang tidak mengenalinya mengabaikannya.
// Hanya PDF sungguhan yang dipasang ke iframe; berkas lain (mis. halaman galat HTML dari proksi) tampil sebagai galat
// dengan tombol unduh.
const PdfViewer = ({ fileUrl, judul, aktif = true, tampilan, sx, onTidakAda, onAda, onGagal }) => {
  const { objectUrl, isLoading, error, kodeGalat, statusGalat } = usePdfObjectUrl(fileUrl, aktif);
  useEffect(() => { if (statusGalat === 404) onTidakAda?.(); }, [statusGalat, onTidakAda]);
  useEffect(() => { if (objectUrl) onAda?.(); }, [objectUrl, onAda]);
  useEffect(() => { if (error && statusGalat !== 404) onGagal?.(); }, [error, statusGalat, onGagal]);
  const [mengunduh, setMengunduh] = useState(false);
  const [galatUnduh, setGalatUnduh] = useState('');

  const unduh = async () => {
    if (mengunduh) return;
    setMengunduh(true);
    setGalatUnduh('');
    try {
      await unduhFile(fileUrl);
    } catch (err) {
      setGalatUnduh(await pesanGalatFile(err, 'File gagal diunduh. Silakan coba lagi.'));
    } finally {
      setMengunduh(false);
    }
  };

  const pusat = { display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' };

  return (
    <Box sx={{ height: '100%', bgcolor: 'grey.100', ...sx }}>
      {isLoading ? (
        <Box sx={pusat}>
          <CircularProgress />
        </Box>
      ) : error ? (
        <Box sx={{ ...pusat, flexDirection: 'column', gap: 1.5, p: 2, textAlign: 'center' }}>
          <Typography color="error" role="alert">{error}</Typography>
          {kodeGalat === KODE_BUKAN_PDF && (
            <Button
              variant="outlined"
              onClick={unduh}
              disabled={mengunduh}
              startIcon={<IconDownload size={16} aria-hidden="true" />}
            >
              {mengunduh ? 'Mengunduh...' : 'Unduh berkas'}
            </Button>
          )}
          {galatUnduh && <Typography color="error" variant="body2" role="alert">{galatUnduh}</Typography>}
        </Box>
      ) : objectUrl ? (
        <Box component="iframe" src={tampilan ? `${objectUrl}#${tampilan}` : objectUrl} title={judul || 'Pratinjau PDF'} sx={{ border: 0, width: '100%', height: '100%' }} />
      ) : null}
    </Box>
  );
};

PdfViewer.propTypes = {
  fileUrl: PropTypes.string,
  judul: PropTypes.string,
  aktif: PropTypes.bool,
  tampilan: PropTypes.string,
  sx: PropTypes.object,
  /** Server menjawab 404: berkas versi itu tidak ada. */
  onTidakAda: PropTypes.func,
  /** PDF sudah dipasang di penampil. */
  onAda: PropTypes.func,
  /** Gagal dimuat karena sebab selain 404 (jaringan, server, atau bukan PDF). */
  onGagal: PropTypes.func,
};

export default PdfViewer;
