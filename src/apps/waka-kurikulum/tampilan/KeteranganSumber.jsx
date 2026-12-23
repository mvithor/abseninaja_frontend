// Tombol keterangan di pojok kartu (.inf) dengan popover 320 px; di ponsel lembar dari bawah. Fokus, Escape, dan klik di
// luar ditangani Popover dan Drawer MUI.
import { useId, useState } from 'react';
import PropTypes from 'prop-types';
import { Drawer, Popover, useMediaQuery } from '@mui/material';
import { BAYANGAN_MENU, MEDIA, PERMUKAAN } from '../../../theme/admin/token.js';
import { VARIABEL } from '../../kepala-sekolah/desain/variabel.js';
import IkonWaka from './IkonWaka.jsx';

/** `sumber` dan `diperbarui` hanya ditampilkan bila diketahui: jangan diisi perkiraan. */
const KeteranganSumber = ({ judul, teks, sumber, diperbarui }) => {
  const [jangkar, setJangkar] = useState(null);
  const ponsel = useMediaQuery(MEDIA.ponsel);
  const id = useId();
  const buka = Boolean(jangkar);
  const tutup = () => setJangkar(null);
  const isi = (
    <div className="wk ip" style={VARIABEL} role="dialog" aria-labelledby={id}>
      <h3 id={id}>{judul}</h3>
      <p>{teks}</p>
      {(sumber || diperbarui) && (
        <dl>
          {sumber && <><dt>Sumber</dt><dd>{sumber}</dd></>}
          {diperbarui && <><dt>Diperbarui</dt><dd>{diperbarui}</dd></>}
        </dl>
      )}
    </div>
  );
  return (
    <>
      <button
        type="button"
        className="inf"
        aria-haspopup="dialog"
        aria-expanded={buka}
        aria-label={`Keterangan: ${judul}`}
        onClick={(e) => setJangkar(e.currentTarget)}
      >
        <IkonWaka nama="info" />
      </button>
      {ponsel ? (
        <Drawer anchor="bottom" open={buka} onClose={tutup} slotProps={{ paper: { sx: { borderRadius: '12px 12px 0 0' } } }}>
          {isi}
        </Drawer>
      ) : (
        <Popover
          open={buka}
          anchorEl={jangkar}
          onClose={tutup}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          slotProps={{
            paper: {
              sx: {
                width: 320, maxWidth: 'calc(100vw - 24px)', mt: '6px', borderRadius: '12px',
                border: `1px solid ${PERMUKAAN.garis}`, boxShadow: BAYANGAN_MENU,
              },
            },
          }}
        >
          {isi}
        </Popover>
      )}
    </>
  );
};

KeteranganSumber.propTypes = {
  judul: PropTypes.string.isRequired, teks: PropTypes.string.isRequired, sumber: PropTypes.string, diperbarui: PropTypes.string,
};

export default KeteranganSumber;
