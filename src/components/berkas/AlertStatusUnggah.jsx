import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { Box, Button, Stack, Typography } from '@mui/material';
import { IconListCheck, IconRefresh, IconSend } from '@tabler/icons-react';
import AlertOtomatis from '../alerts/AlertOtomatis';

/**
 * Menampilkan status proses ulang otomatis (`onStatus` dari `kirimUnggah`) dan galat unggahan
 * hasil `analisisGalatUnggah` / `ekstrakInfoGalatUnggah`.
 *
 * - Untuk `hasilTidakPasti` (jaringan putus, batas waktu, 502 proksi non-JSON): meminta memeriksa
 *   daftar dan memuat ulang data terlebih dahulu sebelum menawarkan tombol kirim ulang.
 * - Untuk `perluMuatUlang` (409 `SEMESTER_BERUBAH`): menampilkan tombol muat ulang data.
 */
export default function AlertStatusUnggah({
  statusUnggah = null,
  galatUnggah = null,
  labelDaftar = 'daftar',
  sedangMengirim = false,
  onTutup,
  onPeriksaDaftar,
  onMuatUlang,
  onCobaLagi,
  sx,
}) {
  const [sudahMuatUlang, setSudahMuatUlang] = useState(false);

  useEffect(() => {
    setSudahMuatUlang(false);
  }, [galatUnggah]);

  const tampilStatus =
    sedangMengirim &&
    statusUnggah &&
    (statusUnggah.tahap === 'menunggu_ulang' ||
      (statusUnggah.tahap === 'mengirim' && statusUnggah.percobaan > 1)) &&
    statusUnggah.pesan;

  const tampilGalat = Boolean(galatUnggah && !galatUnggah.dibatalkan && galatUnggah.pesan);

  if (!tampilStatus && !tampilGalat) return null;

  const tanganiMuatUlang = async () => {
    if (typeof onMuatUlang === 'function') {
      await onMuatUlang();
      setSudahMuatUlang(true);
      return;
    }
    if (typeof window !== 'undefined' && window.location) {
      window.location.reload();
    }
  };

  return (
    <Stack spacing={1.5} sx={{ mb: 2, ...sx }}>
      {tampilStatus ? (
        <AlertOtomatis severity="info" durasi={0} onTutup={() => {}}>
          {statusUnggah.pesan}
        </AlertOtomatis>
      ) : null}

      {tampilGalat ? (
        <AlertOtomatis
          severity={galatUnggah.hasilTidakPasti || galatUnggah.perluMuatUlang ? 'warning' : 'error'}
          durasi={0}
          tombolTutup={Boolean(onTutup)}
          onTutup={onTutup || (() => {})}
        >
          <Typography variant="body2">{galatUnggah.pesan}</Typography>

          {galatUnggah.hasilTidakPasti ? (
            <Box sx={{ mt: 1 }}>
              <Typography variant="caption" display="block" sx={{ mb: 1 }}>
                {sudahMuatUlang
                  ? `Data sudah dimuat ulang. Jika belum tercatat di ${labelDaftar}, kirim ulang unggahan.`
                  : `Periksa ${labelDaftar} dan muat ulang data terlebih dahulu sebelum mengirim ulang agar tidak terjadi duplikasi.`}
              </Typography>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                {typeof onPeriksaDaftar === 'function' ? (
                  <Button
                    size="small"
                    variant="outlined"
                    color="inherit"
                    startIcon={<IconListCheck size={15} />}
                    onClick={onPeriksaDaftar}
                    disabled={sedangMengirim}
                  >
                    Periksa {labelDaftar.charAt(0).toUpperCase() + labelDaftar.slice(1)}
                  </Button>
                ) : null}
                <Button
                  size="small"
                  variant="outlined"
                  color="inherit"
                  startIcon={<IconRefresh size={15} />}
                  onClick={tanganiMuatUlang}
                  disabled={sedangMengirim}
                >
                  Muat Ulang Data
                </Button>
                {sudahMuatUlang && typeof onCobaLagi === 'function' ? (
                  <Button
                    size="small"
                    variant="contained"
                    color="warning"
                    startIcon={<IconSend size={15} />}
                    onClick={onCobaLagi}
                    disabled={sedangMengirim}
                  >
                    Kirim Ulang
                  </Button>
                ) : null}
              </Stack>
            </Box>
          ) : galatUnggah.perluMuatUlang ? (
            <Box sx={{ mt: 1 }}>
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                startIcon={<IconRefresh size={15} />}
                onClick={tanganiMuatUlang}
                disabled={sedangMengirim}
              >
                Muat Ulang Data
              </Button>
            </Box>
          ) : galatUnggah.dapatDiulangManual && typeof onCobaLagi === 'function' ? (
            <Box sx={{ mt: 1 }}>
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                startIcon={<IconSend size={15} />}
                onClick={onCobaLagi}
                disabled={sedangMengirim}
              >
                Kirim Ulang
              </Button>
            </Box>
          ) : null}
        </AlertOtomatis>
      ) : null}
    </Stack>
  );
}

AlertStatusUnggah.propTypes = {
  statusUnggah: PropTypes.shape({
    tahap: PropTypes.string,
    percobaan: PropTypes.number,
    pesan: PropTypes.string,
  }),
  galatUnggah: PropTypes.shape({
    pesan: PropTypes.string,
    dibatalkan: PropTypes.bool,
    hasilTidakPasti: PropTypes.bool,
    perluMuatUlang: PropTypes.bool,
    dapatDiulangManual: PropTypes.bool,
  }),
  labelDaftar: PropTypes.string,
  sedangMengirim: PropTypes.bool,
  onTutup: PropTypes.func,
  onPeriksaDaftar: PropTypes.func,
  onMuatUlang: PropTypes.func,
  onCobaLagi: PropTypes.func,
  sx: PropTypes.object,
};
