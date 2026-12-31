import { useId, useState } from 'react';
import PropTypes from 'prop-types';
import { IconButton, Popover, Typography } from '@mui/material';
import { IconInfoCircle } from '@tabler/icons-react';

/**
 * Ikon info yang membuka popover berisi `meta.cara_hitung`. Tombolnya dapat difokus dan dibuka dengan papan ketik;
 * Esc menutup dan fokus kembali ke tombol (perilaku Popover MUI).
 */
const InfoCaraHitung = ({ judul, teks }) => {
  const [jangkar, setJangkar] = useState(null);
  const idPopover = useId();
  if (typeof teks !== 'string' || teks.trim() === '') return null;
  const buka = Boolean(jangkar);

  return (
    <>
      <IconButton
        size="small"
        aria-label={`Cara hitung: ${judul}`}
        aria-haspopup="dialog"
        aria-expanded={buka}
        aria-controls={buka ? idPopover : undefined}
        onClick={(e) => setJangkar(e.currentTarget)}
      >
        <IconInfoCircle size={18} stroke={1.5} aria-hidden="true" />
      </IconButton>
      <Popover
        id={idPopover}
        open={buka}
        anchorEl={jangkar}
        onClose={() => setJangkar(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{
          paper: {
            role: 'dialog',
            'aria-label': `Cara hitung: ${judul}`,
            sx: {
              p: 2, maxWidth: 'min(320px, calc(100vw - 32px))', boxShadow: 'none', border: '1px solid', borderColor: 'divider', borderRadius: '8px',
            },
          },
        }}
      >
        <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 0.5 }}>Cara hitung</Typography>
        <Typography variant="body2">{teks}</Typography>
      </Popover>
    </>
  );
};

InfoCaraHitung.propTypes = {
  judul: PropTypes.string.isRequired,
  teks: PropTypes.string,
};

export default InfoCaraHitung;
