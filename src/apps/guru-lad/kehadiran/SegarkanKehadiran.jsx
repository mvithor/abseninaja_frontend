import { useEffect, useSyncExternalStore } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, CircularProgress, Typography,
} from '@mui/material';
import { IconRefresh } from '@tabler/icons-react';
import AlertOtomatis from 'src/components/alerts/AlertOtomatis';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { jamDiZona } from '../../presensi-pegawai/aturanPresensi';

/** Jam menurut zona sekolah dari waktu server: "08.05". */
const jamSekolah = (iso, zona) => jamDiZona(iso, zona)?.replace(':', '.') ?? '';

/**
 * Penyegaran kehadiran pada tab Kehadiran kelas dari Abseninaja (28.12.8). Terpasang berarti tab terbuka: memanggil saat
 * itu dan setiap jendela kembali fokus (paling cepat 10 detik sesudah putaran sebelumnya). Tab ini ditinggalkan atau tab peramban disembunyikan membatalkan jeda yang
 * sedang ditunggu. `penyegar` dari `usePenyegarKehadiran` menahan panggilan ganda.
 */
export default function SegarkanKehadiran({ penyegar }) {
  const zona = useSchoolTimezone();
  const {
    memuat, catatan, disegarkanPada, henti,
  } = useSyncExternalStore(penyegar.langgan, penyegar.keadaan);

  useEffect(() => {
    penyegar.jalankan();
    const kembali = () => {
      if (document.visibilityState === 'hidden') penyegar.tinggalkan();
      else penyegar.jalankan({ otomatis: true });
    };
    window.addEventListener('focus', kembali);
    document.addEventListener('visibilitychange', kembali);
    return () => {
      window.removeEventListener('focus', kembali);
      document.removeEventListener('visibilitychange', kembali);
      penyegar.tinggalkan();
    };
  }, [penyegar]);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: '8px 16px' }}>
        {disegarkanPada && (
          <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
            {`Kehadiran diperbarui dari Abseninaja pukul ${jamSekolah(disegarkanPada, zona)}.`}
          </Typography>
        )}
        {!henti && (
          <Button
            variant="outlined"
            onClick={() => penyegar.jalankan()}
            disabled={memuat}
            startIcon={memuat ? <CircularProgress size={16} color="inherit" /> : <IconRefresh size={18} />}
            sx={{ textTransform: 'none', minHeight: 40, width: { xs: '100%', sm: 'auto' } }}
          >
            {memuat ? 'Memperbarui kehadiran' : 'Perbarui kehadiran'}
          </Button>
        )}
      </Box>
      {catatan && (
        <AlertOtomatis severity={catatan.severity} durasi={0} tombolTutup onTutup={penyegar.tutupCatatan}>{catatan.teks}</AlertOtomatis>
      )}
    </Box>
  );
}

SegarkanKehadiran.propTypes = {
  penyegar: PropTypes.shape({
    jalankan: PropTypes.func.isRequired,
    tinggalkan: PropTypes.func.isRequired,
    keadaan: PropTypes.func.isRequired,
    langgan: PropTypes.func.isRequired,
    tutupCatatan: PropTypes.func.isRequired,
  }).isRequired,
};
