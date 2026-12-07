import { useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { hanyaPortalArsip, tujuanSaatDitolak } from 'src/portals/registry';

// Akun yang satu-satunya portalnya Arsip tidak masuk halaman LAD. Akun lain tidak disentuh: akses LAD tetap
// diputuskan server. Diputuskan saat MASUK saja, supaya persona yang hilang sesaat di tengah pengisian nilai
// tidak melempar guru keluar dan membuang isian yang belum tersimpan.
const GerbangMasukLad = () => {
  const user = useSelector((state) => state.user);
  const { pathname } = useLocation();
  const [tujuan] = useState(() => (hanyaPortalArsip(user) ? tujuanSaatDitolak(user, pathname) : null));

  return tujuan ? <Navigate to={tujuan} replace /> : <Outlet />;
};

export default GerbangMasukLad;
