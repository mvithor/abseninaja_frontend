// Susunan blok dasbor admin (hal 2): kepala, spanduk, agenda, penyiapan, ringkasan, lalu dua kolom (tindakan di kiri, gambaran di kanan).
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Box } from '@mui/material';
import { MEDIA } from '../../../theme/admin/token.js';
import KepalaHalaman from './blok/KepalaHalaman.jsx';
import AgendaBersyarat from './blok/AgendaBersyarat.jsx';
import Ringkasan from './blok/Ringkasan.jsx';
import PerluDitindaklanjuti from './blok/PerluDitindaklanjuti.jsx';
import SesiMengajar from './blok/SesiMengajar.jsx';
import RincianKehadiran from './blok/RincianKehadiran.jsx';
import KelasPerluDicek from './blok/KelasPerluDicek.jsx';
import KartuPengumuman from '../pengumuman/KartuPengumuman.jsx';
import { PenyediaToast } from './umum/Toast.jsx';
import { PONSEL } from './umum/layar.js';
import PanelPenyiapan from './blok/PanelPenyiapan.jsx';
import { SpandukJamSekolah, SpandukLibur } from './blok/SpandukDasbor.jsx';
import { tampilPeringatanJam } from './aturan/keadaan.js';
import { kueriRingkasan, useHariSekolah } from './kueri.js';
import useKeadaan, { usePenyiapan } from './useKeadaan.js';

const JARAK = { gap: '28px', [PONSEL]: { gap: '18px' } };
const kolom = { display: 'flex', flexDirection: 'column', minWidth: 0, ...JARAK };

const IsiDasbor = () => {
  const [dialogSesi, setDialogSesi] = useState(null);
  const penyiapan = usePenyiapan();
  const keadaan = useKeadaan();
  const { data: ringkasan } = useQuery(kueriRingkasan(useHariSekolah()));

  return (
    <PenyediaToast>
      <Box sx={{ display: 'flex', flexDirection: 'column', ...JARAK }}>
        <KepalaHalaman />
        {keadaan.libur && <SpandukLibur sekolahBerikutnya={keadaan.sekolahBerikutnya} />}
        <AgendaBersyarat />
        <PanelPenyiapan penyiapan={penyiapan} />
        {tampilPeringatanJam(ringkasan, penyiapan) && <SpandukJamSekolah />}
        <Ringkasan onSesi={() => setDialogSesi({ sorot: null })} />
        <Box
          sx={{
            display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', alignItems: 'start', ...JARAK,
            [`@media ${MEDIA.sidebarTetap}`]: { gridTemplateColumns: 'minmax(0, 1fr) clamp(316px, 34.5%, 372px)' },
          }}
        >
          <Box sx={kolom}>
            <PerluDitindaklanjuti onLihatSesi={(sorot) => setDialogSesi({ sorot })} />
            <SesiMengajar dialog={dialogSesi} onDialog={setDialogSesi} />
          </Box>
          <Box sx={kolom}>
            <RincianKehadiran />
            <KelasPerluDicek />
            <KartuPengumuman />
          </Box>
        </Box>
      </Box>
    </PenyediaToast>
  );
};

export default IsiDasbor;
