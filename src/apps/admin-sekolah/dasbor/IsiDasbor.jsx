// Susunan blok dasbor admin (hal 2): kepala, spanduk, agenda, penyiapan, ringkasan, lalu dua kolom (tindakan di kiri, gambaran di kanan).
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
import PengingatPenyiapan from './blok/PengingatPenyiapan.jsx';
import { SpandukJamSekolah, SpandukLibur } from './blok/SpandukDasbor.jsx';
import { sudahBerjalan, tampilPeringatanJam } from './aturan/keadaan.js';
import { kueriRingkasan, useHariSekolah } from './kueri.js';
import useKeadaan, { usePenyiapan } from './useKeadaan.js';

const JARAK = { gap: '28px', [PONSEL]: { gap: '18px' } };
const kolom = { display: 'flex', flexDirection: 'column', minWidth: 0, ...JARAK };
// Dua kolom: baris pertama diregang setinggi kolom kiri, sehingga kartu terakhir di kolom kanan baris itu ikut
// memanjang. Satu kolom: urutan dan tinggi mengikuti isi.
const DUA_KOLOM = {
  gridTemplateColumns: 'minmax(0, 1fr) clamp(316px, 34.5%, 372px)',
  gridTemplateAreas: '"kiri atas" ". bawah"',
  '& > :nth-of-type(1)': { gridArea: 'kiri', alignSelf: 'start' },
  '& > :nth-of-type(2)': { gridArea: 'atas' },
  '& > :nth-of-type(3)': { gridArea: 'bawah' },
};

const IsiDasbor = () => {
  const penyiapan = usePenyiapan();
  const keadaan = useKeadaan();
  const { data: ringkasan, error: galatRingkasan } = useQuery(kueriRingkasan(useHariSekolah()));
  const berjalan = sudahBerjalan(penyiapan, ringkasan);
  // Sebelum ringkasan menjawab belum diketahui sekolahnya sudah berjalan atau belum: panel tidak berkedip lalu menyusut.
  const untukPanel = !berjalan && (ringkasan !== undefined || galatRingkasan) ? penyiapan : null;
  const peringatanJam = tampilPeringatanJam(ringkasan, penyiapan);

  return (
    <PenyediaToast>
      <Box sx={{ display: 'flex', flexDirection: 'column', ...JARAK }}>
        <KepalaHalaman />
        {keadaan.libur && <SpandukLibur sekolahBerikutnya={keadaan.sekolahBerikutnya} />}
        <AgendaBersyarat />
        <PanelPenyiapan penyiapan={untukPanel} />
        {berjalan && <PengingatPenyiapan penyiapan={penyiapan} jamDiperingatkan={peringatanJam} />}
        {peringatanJam && <SpandukJamSekolah />}
        <Ringkasan />
        <Box
          sx={{
            display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', ...JARAK,
            [`@media ${MEDIA.sidebarTetap}`]: DUA_KOLOM,
          }}
        >
          <Box sx={kolom}>
            <PerluDitindaklanjuti />
            <SesiMengajar />
          </Box>
          <Box sx={kolom}>
            <RincianKehadiran />
            <KelasPerluDicek />
          </Box>
          <Box sx={kolom}>
            <KartuPengumuman />
          </Box>
        </Box>
      </Box>
    </PenyediaToast>
  );
};

export default IsiDasbor;
