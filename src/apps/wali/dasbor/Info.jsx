// Tombol "Cara menghitung" di tiap kartu. Desktop: kartu kecil di bawah tombol; ponsel: lembar dari bawah. Esc menutup dan
// fokus kembali ke tombol (perilaku Popover MUI).
import { useId, useState } from 'react';
import PropTypes from 'prop-types';
import { Popover, useMediaQuery } from '@mui/material';
import { IconInfoCircle } from '@tabler/icons-react';
import { VARIABEL } from 'src/apps/kepala-sekolah/desain/variabel';
import { MEDIA } from 'src/theme/admin/token';

// Popover menulis posisinya sebagai gaya sebaris, jadi lembar bawah harus menimpanya.
const LEMBAR = {
  position: 'fixed', top: 'auto !important', left: '0 !important', right: 0, bottom: 0, width: '100%', maxWidth: '100% !important',
  maxHeight: '80vh', m: 0, borderRadius: '12px 12px 0 0', borderWidth: '1px 0 0', pb: 'env(safe-area-inset-bottom)',
};

const Info = ({ judul, sumber, diperbarui, teks }) => {
  const [jangkar, setJangkar] = useState(null);
  const ponsel = useMediaQuery(MEDIA.ponsel);
  const id = useId();
  const buka = Boolean(jangkar);
  return (
    <>
      <button
        type="button"
        className="inf"
        aria-label={`Cara menghitung: ${judul}`}
        aria-haspopup="dialog"
        aria-expanded={buka}
        onClick={(e) => setJangkar(e.currentTarget)}
      >
        <IconInfoCircle size={18} stroke={1.8} aria-hidden="true" />
      </button>
      <Popover
        open={buka}
        anchorEl={jangkar}
        onClose={() => setJangkar(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: -6, horizontal: 'right' }}
        slotProps={{
          backdrop: { invisible: !ponsel },
          paper: {
            className: 'bw',
            role: 'dialog',
            'aria-labelledby': id,
            sx: (t) => ({
              ...VARIABEL, width: 320, maxWidth: 'calc(100vw - 24px)', border: `1px solid ${t.palette.divider}`, borderRadius: '12px',
              ...(ponsel && LEMBAR),
            }),
          },
        }}
      >
        <div className="ip">
          <h3 id={id}>{judul}</h3>
          <p>{teks}</p>
          <dl>
            <dt>Sumber</dt>
            <dd>{sumber}</dd>
            {diperbarui && (
              <>
                <dt>Diperbarui</dt>
                <dd>{diperbarui}</dd>
              </>
            )}
          </dl>
        </div>
      </Popover>
    </>
  );
};

Info.propTypes = {
  judul: PropTypes.string.isRequired, sumber: PropTypes.string.isRequired, teks: PropTypes.string.isRequired, diperbarui: PropTypes.string,
};

export default Info;
