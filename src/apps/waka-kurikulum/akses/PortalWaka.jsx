// Pembungkus rute layar Admin Sekolah yang dibuka lewat portal Waka: memastikan server mendukung, lalu memberi tahu
// layar di bawahnya bahwa portalnya Waka (lihat portals/konteksLayar.js). Dipasang di Router, di bawah penjaga persona.
import { useSelector } from 'react-redux';
import { Outlet, useLocation } from 'react-router-dom';
import { Alert, Box, Button, CircularProgress } from '@mui/material';
import { PORTAL_WAKA } from '../../../portals/aksesLayar.js';
import { KonteksPortalLayar } from '../../../portals/konteksLayar.js';
import { PESAN_BELUM_DIDUKUNG, PESAN_GAGAL_MEMERIKSA, berdesain, kunciLayar } from './aturanPortalWaka.js';
import BingkaiDesain from './BingkaiDesain.jsx';
import RuangSemester from './RuangSemester.jsx';
import useAksesWaka from './useAksesWaka.js';

const PortalWaka = () => {
  const { didukung, semesterSusun, memeriksa, galat, ulang } = useAksesWaka();
  const userId = useSelector((state) => state.user?.userId);
  const { pathname } = useLocation();

  if (memeriksa) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="200px">
        <CircularProgress aria-label="Memeriksa ketersediaan menu" />
      </Box>
    );
  }
  if (galat) {
    return (
      <Alert severity="warning" action={<Button color="inherit" size="small" onClick={ulang}>Coba lagi</Button>}>
        {PESAN_GAGAL_MEMERIKSA}
      </Alert>
    );
  }
  if (!didukung) return <Alert severity="info">{PESAN_BELUM_DIDUKUNG}</Alert>;

  // `key` akun: isian, pilihan semester, dan isi layar tidak terbawa ke akun lain.
  const isi = (
    <RuangSemester key={userId} userId={userId} kunci={kunciLayar(pathname)} semesterDidukung={semesterSusun}>
      <Outlet />
    </RuangSemester>
  );
  return (
    <KonteksPortalLayar.Provider value={PORTAL_WAKA}>
      <Box sx={{ pb: 5 }}>
        {berdesain(pathname) ? <BingkaiDesain>{isi}</BingkaiDesain> : isi}
      </Box>
    </KonteksPortalLayar.Provider>
  );
};

export default PortalWaka;
