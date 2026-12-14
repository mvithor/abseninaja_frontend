// Panel samping rincian satu sesi (kelas .sx-pn rancangan); di ponsel lembar dari bawah. Kontrak props:
//   sesiId    sesi yang dibuka; null = panel tertutup
//   tanggal   'YYYY-MM-DD' sesi itu
//   sesiAwal  baris daftar untuk kepala panel sebelum rincian tiba; boleh null
//   meta      meta daftar (zona, jam server, hari ini); boleh null
//   onTutup   menutup panel
// Modal MUI: latar gelap, fokus terkunci, Esc, dan fokus kembali ke pemicu. Toast tetap tampil di samping panel
// (ToastSesi.jsx). Isi dan permintaannya ada di rincian/LembarRincian.jsx.
// Nama murid dan isi jurnal hanya ditampilkan: jangan ke log, URL, penyimpanan, atau telemetri.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { Dialog, useTheme } from '@mui/material';
import { HURUF_ISI } from '../../../theme/admin/token.js';
import { PONSEL } from '../dasbor/umum/layar.js';
import { bentukMeta, bentukSesi } from './bentuk.js';
import LembarRincian, { ID_JUDUL, ID_KETERANGAN } from './rincian/LembarRincian.jsx';

const LAMA_GESER_MS = 180;
const LAMA_LATAR_MS = 160;

const PanelRincian = ({ sesiId = null, tanggal, sesiAwal = null, meta = null, onTutup }) => {
  const gerakMati = useTheme().admin?.kurangiGerak;
  const buka = Boolean(sesiId);

  // Saat menutup `sesiId` sudah null: isi terakhir disimpan supaya tetap tampil selama transisi keluar.
  const [tersimpan, setTersimpan] = useState(null);
  const kini = buka ? { sesiId, tanggal, sesiAwal, meta } : null;
  if (kini && Object.keys(kini).some((k) => tersimpan?.[k] !== kini[k])) setTersimpan(kini);
  const isi = kini ?? tersimpan;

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
      aria-labelledby={ID_JUDUL}
      aria-describedby={ID_KETERANGAN}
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
            width: 480, maxWidth: '100%', height: '100%', maxHeight: '100%', borderRadius: 0,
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
      {isi && <LembarRincian key={isi.sesiId} {...isi} onTutup={onTutup} />}
    </Dialog>
  );
};

PanelRincian.propTypes = {
  sesiId: PropTypes.string,
  tanggal: PropTypes.string.isRequired,
  sesiAwal: bentukSesi,
  meta: bentukMeta,
  onTutup: PropTypes.func.isRequired,
};

export default PanelRincian;
