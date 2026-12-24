// Kerangka dialog rancangan (.dlg), semua dashboard: 520 px bersudut 20, di ponsel lembar dari bawah. `garis`: kepala dengan tombol tutup dan
// garis pemisah (form Tenggat, riwayat versi). Selama `sibuk`, dialog tidak bisa ditutup.
import { useId } from 'react';
import PropTypes from 'prop-types';
import { Dialog, useMediaQuery } from '@mui/material';
import { BAYANGAN_MENU, LATAR_GELAP_DIALOG, MEDIA } from '../../theme/admin/token.js';
import { VARIABEL } from '../../theme/admin/variabel.js';
import Ikon from './Ikon.jsx';
import './ui.css';

const KerangkaDialog = ({
  buka, onTutup, judul, sub, kaki, garis = false, lebar = 520, sibuk = false, kelas = '', children,
}) => {
  const id = useId();
  const ponsel = useMediaQuery(MEDIA.ponsel);
  return (
    <Dialog
      open={buka}
      onClose={sibuk ? undefined : onTutup}
      maxWidth={false}
      aria-labelledby={id}
      sx={ponsel ? { '& .MuiDialog-container': { alignItems: 'flex-end' } } : undefined}
      slotProps={{
        backdrop: { sx: { backgroundColor: LATAR_GELAP_DIALOG } },
        paper: {
          className: ['ui', 'ui-dlg', garis && 'garis', kelas].filter(Boolean).join(' '),
          style: VARIABEL,
          sx: {
            m: 0,
            width: ponsel ? '100%' : lebar,
            maxWidth: ponsel ? '100%' : 'calc(100% - 32px)',
            maxHeight: ponsel ? '92%' : 'calc(100% - 32px)',
            display: 'flex',
            flexDirection: 'column',
            borderRadius: ponsel ? '12px 12px 0 0' : '20px',
            boxShadow: BAYANGAN_MENU,
          },
        },
      }}
    >
      <div className="dlg-h">
        <div>
          <h2 id={id}>{judul}</h2>
          {sub && <p>{sub}</p>}
        </div>
        {garis && (
          <button type="button" className="wib" onClick={onTutup} disabled={sibuk} aria-label="Tutup">
            <Ikon nama="x" s={20} w={2} />
          </button>
        )}
      </div>
      <div className="dlg-b">{children}</div>
      {kaki && <div className="dlg-f">{kaki}</div>}
    </Dialog>
  );
};

KerangkaDialog.propTypes = {
  buka: PropTypes.bool.isRequired,
  onTutup: PropTypes.func.isRequired,
  judul: PropTypes.string.isRequired,
  sub: PropTypes.node,
  kaki: PropTypes.node,
  garis: PropTypes.bool,
  lebar: PropTypes.number,
  sibuk: PropTypes.bool,
  kelas: PropTypes.string,
  children: PropTypes.node,
};

export default KerangkaDialog;
