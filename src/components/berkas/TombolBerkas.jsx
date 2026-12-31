import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Box, Button, CircularProgress } from '@mui/material';
import { IconDownload, IconExternalLink, IconEye } from '@tabler/icons-react';
import AlertOtomatis from '../alerts/AlertOtomatis';
import { formatUkuranBerkas, pilihSumberBerkas } from '../../utils/berkas';
import { bukaUrlWarisan, ekstrakGalatUnduh, unduhBerkas } from '../../utils/unduhBerkas';
import DialogPratinjauBerkas from './DialogPratinjauBerkas';

/**
 * Tombol serbaguna untuk membuka atau mengunduh berkas privat maupun URL warisan.
 * - `berkas` diprioritaskan; bila `null`/kosong, memakai `urlLama` (http/https, tab baru `noopener,noreferrer`).
 * - Gambar aman (JPEG/PNG/WebP) dan PDF membuka `DialogPratinjauBerkas` saat diklik (mode otomatis).
 * - HEIC, dokumen Office, atau mode `unduh` langsung mengunduh saat diklik tanpa `window.open`.
 */
export default function TombolBerkas({
  berkas = null,
  urlLama = null,
  label,
  mode = 'otomatis',
  judulDialog,
  variant = 'outlined',
  size = 'small',
  color = 'primary',
  disabled = false,
  fullWidth = false,
  tampilkanUkuran = false,
  teksKosong = null,
  sembunyikanAlert = false,
  onGalat,
  sx,
}) {
  const [dialogBuka, setDialogBuka] = useState(false);
  const [sedangMengunduh, setSedangMengunduh] = useState(false);
  const [galat, setGalat] = useState('');
  const pengontrolRef = useRef(null);

  useEffect(() => () => {
    pengontrolRef.current?.abort();
  }, []);

  const sumber = pilihSumberBerkas(berkas, urlLama);
  if (!sumber) return teksKosong;

  const bukaDialog =
    sumber.jenis === 'berkas' &&
    (mode === 'pratinjau' || (mode === 'otomatis' && sumber.bisaPratinjau));

  const ukuranTeks =
    tampilkanUkuran && sumber.jenis === 'berkas' ? formatUkuranBerkas(sumber.ukuran) : '';

  const labelBawaan =
    sumber.jenis === 'warisan'
      ? 'Lihat Berkas'
      : bukaDialog
        ? 'Lihat Berkas'
        : 'Unduh Berkas';
  const teksTombol = label || labelBawaan;
  const teksFinal = ukuranTeks ? `${teksTombol} (${ukuranTeks})` : teksTombol;

  const tanganiKlik = async (event) => {
    event?.stopPropagation?.();
    setGalat('');

    if (sumber.jenis === 'warisan') {
      try {
        bukaUrlWarisan(sumber.url);
      } catch (err) {
        const info = await ekstrakGalatUnduh(err);
        if (!sembunyikanAlert) setGalat(info.pesan);
        onGalat?.(info.pesan, info);
      }
      return;
    }

    if (bukaDialog) {
      setDialogBuka(true);
      return;
    }

    if (sedangMengunduh) return;

    const pengontrol = new AbortController();
    pengontrolRef.current?.abort();
    pengontrolRef.current = pengontrol;
    setSedangMengunduh(true);

    try {
      await unduhBerkas(sumber.berkas, { signal: pengontrol.signal });
    } catch (err) {
      const info = await ekstrakGalatUnduh(err);
      if (!info.dibatalkan) {
        if (!sembunyikanAlert) setGalat(info.pesan);
        onGalat?.(info.pesan, info);
      }
    } finally {
      if (pengontrolRef.current === pengontrol) {
        pengontrolRef.current = null;
      }
      setSedangMengunduh(false);
    }
  };

  const ikon = sedangMengunduh ? (
    <CircularProgress size={16} />
  ) : sumber.jenis === 'warisan' ? (
    <IconExternalLink size={16} />
  ) : bukaDialog ? (
    <IconEye size={16} />
  ) : (
    <IconDownload size={16} />
  );

  return (
    <>
      <Box sx={{ display: fullWidth ? 'block' : 'inline-flex', flexDirection: 'column', gap: 1 }}>
        <Button
          type="button"
          variant={variant}
          size={size}
          color={color}
          fullWidth={fullWidth}
          disabled={disabled || sedangMengunduh}
          startIcon={ikon}
          onClick={tanganiKlik}
          sx={sx}
        >
          {sedangMengunduh ? 'Mengunduh...' : teksFinal}
        </Button>

        {galat && !sembunyikanAlert ? (
          <Box onClick={(event) => event.stopPropagation()}>
            <AlertOtomatis severity="error" tombolTutup onTutup={() => setGalat('')}>
              {galat}
            </AlertOtomatis>
          </Box>
        ) : null}
      </Box>

      {dialogBuka && sumber.jenis === 'berkas' ? (
        <DialogPratinjauBerkas
          buka={dialogBuka}
          berkas={sumber.berkas}
          judul={judulDialog}
          onTutup={() => setDialogBuka(false)}
        />
      ) : null}
    </>
  );
}

TombolBerkas.propTypes = {
  berkas: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    tipe: PropTypes.string,
    ukuran: PropTypes.number,
    nama: PropTypes.string,
    unduh: PropTypes.string,
  }),
  urlLama: PropTypes.string,
  label: PropTypes.string,
  mode: PropTypes.oneOf(['otomatis', 'pratinjau', 'unduh']),
  judulDialog: PropTypes.string,
  variant: PropTypes.string,
  size: PropTypes.string,
  color: PropTypes.string,
  disabled: PropTypes.bool,
  fullWidth: PropTypes.bool,
  tampilkanUkuran: PropTypes.bool,
  teksKosong: PropTypes.node,
  sembunyikanAlert: PropTypes.bool,
  onGalat: PropTypes.func,
  sx: PropTypes.object,
};
