// Kulit panel samping (kelas .sx-pn rancangan); di ponsel lembar dari bawah. Modal MUI: latar gelap, fokus terkunci, Esc,
// dan fokus kembali ke pemicu. Dipakai rincian sesi dan riwayat presensi pegawai.
import PropTypes from 'prop-types';
import { Dialog, useTheme } from '@mui/material';
import { HURUF_ISI } from '../../../theme/admin/token.js';
import { PONSEL } from '../dasbor/umum/layar.js';

const LAMA_GESER_MS = 180;
const LAMA_LATAR_MS = 160;

/** `lebar`: lebar panel di layar bukan ponsel (px); riwayat presensi memakai 620 (revisi rancangan 16 Des). */
const PanelSamping = ({ buka, onTutup, labelledby, describedby, lebar = 480, children }) => {
  const gerakMati = useTheme().admin?.kurangiGerak;

  // Masuk dan keluar bergeser 24 px: dari kanan, di ponsel dari bawah. Nama dibedakan karena @keyframes berlaku global.
  const arah = buka ? 'masuk' : 'keluar';
  const gerakGeser = (dari) => (buka
    ? { from: { transform: dari }, to: { transform: 'none' } }
    : { from: { transform: 'none' }, to: { transform: dari } });

  return (
    <Dialog
      open={buka}
      onClose={onTutup}
      maxWidth={false}
      transitionDuration={gerakMati ? 0 : LAMA_GESER_MS}
      aria-labelledby={labelledby}
      aria-describedby={describedby}
      sx={{
        '& .MuiDialog-container': {
          justifyContent: 'flex-end', alignItems: 'stretch',
          [PONSEL]: { justifyContent: 'center', alignItems: 'flex-end' },
        },
      }}
      slotProps={{
        backdrop: { transitionDuration: gerakMati ? 0 : LAMA_LATAR_MS },
        paper: {
          sx: (t) => ({
            m: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden',
            width: lebar, maxWidth: '100%', height: '100%', maxHeight: '100%', borderRadius: 0,
            background: t.admin.warna.kertas, color: t.admin.warna.tinta900, boxShadow: t.admin.bayanganMenu,
            fontFamily: HURUF_ISI, fontSize: '14px', lineHeight: 1.6,
            [`@keyframes ${arah}RincianSamping`]: gerakGeser('translateX(24px)'),
            [`@keyframes ${arah}RincianBawah`]: gerakGeser('translateY(24px)'),
            animation: gerakMati ? 'none' : `${arah}RincianSamping ${LAMA_GESER_MS}ms ease-out forwards`,
            [PONSEL]: {
              width: '100%', height: 'auto', maxHeight: '92%', borderRadius: '16px 16px 0 0',
              ...(!gerakMati && { animationName: `${arah}RincianBawah` }),
            },
          }),
        },
      }}
    >
      {children}
    </Dialog>
  );
};

PanelSamping.propTypes = {
  buka: PropTypes.bool.isRequired, onTutup: PropTypes.func.isRequired, labelledby: PropTypes.string.isRequired,
  describedby: PropTypes.string, lebar: PropTypes.number, children: PropTypes.node,
};

export default PanelSamping;
