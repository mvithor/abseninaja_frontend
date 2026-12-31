import { useEffect, useId, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Alert,
  Box,
  Button,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import { IconCheck, IconCopy } from '@tabler/icons-react';
import CustomOutlinedInput from 'src/components/forms/theme-elements/CustomOutlinedInput';
import { PERINGATAN_TAUTAN_RAHASIA } from './tautanAktivasiWali';

/**
 * Panel menetap untuk menampilkan hasil email dan tautan aktivasi akun wali.
 * Dipakai ulang oleh layar Tambah Wali dan dialog Terbitkan Ulang Tautan Aktivasi.
 * Tautan hanya hidup di memori selama panel terpasang; tidak pernah dicatat ke konsol,
 * URL, atau penyimpanan peramban.
 */
export default function PanelTautanAktivasiWali({
  pesan,
  peringatan = null,
  namaWali = '',
  email = '',
  totalAnak = null,
  linkAktivasi = '',
  peringatanTautan = PERINGATAN_TAUTAN_RAHASIA,
  bungkusPaper = true,
  aksi = null,
}) {
  const [tautanTersalin, setTautanTersalin] = useState(false);
  const [galatSalin, setGalatSalin] = useState('');
  const idInput = useId();

  useEffect(() => {
    setTautanTersalin(false);
    setGalatSalin('');
  }, [linkAktivasi]);

  useEffect(() => {
    if (!tautanTersalin) return undefined;
    const timer = setTimeout(() => setTautanTersalin(false), 2500);
    return () => clearTimeout(timer);
  }, [tautanTersalin]);

  const handleSalinTautan = async () => {
    if (!linkAktivasi) return;
    try {
      await navigator.clipboard.writeText(linkAktivasi);
      setTautanTersalin(true);
      setGalatSalin('');
    } catch {
      setGalatSalin('Salin otomatis tidak tersedia di peramban ini. Pilih teks tautan di atas lalu salin manual.');
    }
  };

  const isi = (
    <Stack spacing={2}>
      {pesan && (
        <Alert severity="success">
          {pesan}
        </Alert>
      )}

      {peringatan && (
        <Alert severity="warning">
          {peringatan}
        </Alert>
      )}

      {namaWali && (
        <Box>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
            Nama Wali Murid
          </Typography>
          <Typography variant="body1" fontWeight={600}>
            {namaWali}
          </Typography>
        </Box>
      )}

      <Box>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
          Email Akun Wali
        </Typography>
        <Typography variant="body1" fontWeight={600} sx={{ wordBreak: 'break-all' }}>
          {email || '-'}
        </Typography>
      </Box>

      {typeof totalAnak === 'number' && totalAnak > 0 && (
        <Box>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
            Murid Tertaut
          </Typography>
          <Typography variant="body2" fontWeight={500}>
            {`Akun wali ini tertaut ke ${totalAnak} murid.`}
          </Typography>
        </Box>
      )}

      {linkAktivasi && (
        <Box>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.75 }}>
            Tautan Aktivasi Akun (bersifat rahasia, sampaikan langsung kepada wali terkait)
          </Typography>
          <Alert severity="warning" sx={{ mb: 1 }}>
            {peringatanTautan}
          </Alert>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ xs: 'stretch', sm: 'center' }}>
            <CustomOutlinedInput
              id={idInput}
              value={linkAktivasi}
              fullWidth
              size="small"
              readOnly
              inputProps={{
                'aria-label': 'Tautan aktivasi akun wali',
                onFocus: (e) => e.target.select(),
              }}
            />
            <Button
              type="button"
              variant="contained"
              color={tautanTersalin ? 'success' : 'primary'}
              startIcon={tautanTersalin ? <IconCheck size={16} /> : <IconCopy size={16} />}
              onClick={handleSalinTautan}
              sx={{ flexShrink: 0, textTransform: 'none' }}
            >
              {tautanTersalin ? 'Tersalin' : 'Salin Tautan'}
            </Button>
          </Stack>
          {galatSalin && (
            <Typography variant="caption" color="error" sx={{ display: 'block', mt: 0.5 }}>
              {galatSalin}
            </Typography>
          )}
        </Box>
      )}

      {aksi}
    </Stack>
  );

  if (!bungkusPaper) return isi;

  return (
    <Paper variant="outlined" sx={{ p: 3, borderRadius: 2 }}>
      {isi}
    </Paper>
  );
}

PanelTautanAktivasiWali.propTypes = {
  pesan: PropTypes.string,
  peringatan: PropTypes.string,
  namaWali: PropTypes.string,
  email: PropTypes.string,
  totalAnak: PropTypes.number,
  linkAktivasi: PropTypes.string,
  peringatanTautan: PropTypes.string,
  bungkusPaper: PropTypes.bool,
  aksi: PropTypes.node,
};
