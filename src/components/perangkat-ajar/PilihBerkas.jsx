import { useRef } from 'react';
import PropTypes from 'prop-types';
import { Box, ButtonBase, Typography } from '@mui/material';
import { IconUpload } from '@tabler/icons-react';
import { formatUkuranFile } from './perangkatAjarConfig';

/**
 * Kotak pilih satu berkas. Validasi dilakukan pemanggil lewat `onPilih`. `slot` (mis. "PDF") disebut pada nama
 * aksesibel agar dua pemilih dapat dibedakan, juga sesudah berkas dipilih.
 */
const PilihBerkas = ({ slot, file, accept, ajakan, keterangan, ikon, warnaIkon, onPilih, terkunci = false }) => {
  const Ikon = ikon;
  const inputRef = useRef(null);
  const nama = file
    ? `${file.name}, ${formatUkuranFile(file.size)}${terkunci ? '' : '. Klik untuk ganti file'}`
    : `${ajakan}. ${keterangan}`;

  const handleChange = (event) => {
    const terpilih = event.target.files?.[0] || null;
    // Reset value supaya memilih file yang sama lagi tetap memicu onChange
    event.target.value = '';
    if (terpilih) onPilih(terpilih);
  };

  return (
    <>
      <input ref={inputRef} type="file" accept={accept} hidden onChange={handleChange} />
      <ButtonBase
        aria-label={`Berkas ${slot}: ${nama}`}
        disabled={terkunci}
        onClick={() => inputRef.current?.click()}
        sx={{
          display: 'block',
          width: '100%',
          border: '2px dashed',
          borderColor: file ? 'primary.main' : 'divider',
          borderRadius: 2,
          p: 3,
          textAlign: 'center',
          '&:hover': { borderColor: 'primary.main' },
          '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
          '&.Mui-disabled': { opacity: 0.6 },
        }}
      >
        {file ? (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1 }}>
            <Ikon size={32} color={warnaIkon} />
            <Box sx={{ textAlign: 'left', minWidth: 0 }}>
              <Typography variant="subtitle1" noWrap>{file.name}</Typography>
              <Typography variant="caption" color="text.secondary">
                {formatUkuranFile(file.size)}{terkunci ? '' : ' · klik untuk ganti file'}
              </Typography>
            </Box>
          </Box>
        ) : (
          <>
            <IconUpload size={32} />
            <Typography variant="subtitle1" sx={{ mt: 1 }}>{ajakan}</Typography>
            <Typography variant="caption" color="text.secondary">{keterangan}</Typography>
          </>
        )}
      </ButtonBase>
    </>
  );
};

PilihBerkas.propTypes = {
  slot: PropTypes.string.isRequired,
  file: PropTypes.shape({ name: PropTypes.string, size: PropTypes.number }),
  accept: PropTypes.string.isRequired,
  ajakan: PropTypes.string.isRequired,
  keterangan: PropTypes.string.isRequired,
  ikon: PropTypes.elementType.isRequired,
  warnaIkon: PropTypes.string,
  onPilih: PropTypes.func.isRequired,
  terkunci: PropTypes.bool,
};

export default PilihBerkas;
