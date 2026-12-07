import { useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { hanyaPortalArsip, tujuanSaatDitolak } from 'src/portals/registry';

// Akun yang satu-satunya portalnya Arsip tidak masuk halaman LAD. Akun lain tidak disentuh: akses LAD tetap
// diputuskan server. Diputuskan saat MASUK ke sebuah halaman, lalu dinilai ulang hanya bila rute anak atau akun
// berganti, atau persona yang tadinya belum diketahui sudah terisi. Persona yang hilang sesaat di tengah
// pengisian nilai (halaman dan akun tetap) tidak melempar guru keluar dan membuang isian yang belum tersimpan.
const GerbangMasukLad = () => {
  const user = useSelector((state) => state.user);
  const { pathname } = useLocation();
  const dasar = `${user.userId}|${pathname}|${Array.isArray(user.daftarPersona)}`;
  const putuskan = () => ({ dasar, tujuan: hanyaPortalArsip(user) ? tujuanSaatDitolak(user, pathname) : null });
  const [keputusan, setKeputusan] = useState(putuskan);
  // Disetel saat render supaya halaman baru tidak sempat terpasang (dan meminta data LAD) sebelum dialihkan.
  if (keputusan.dasar !== dasar) setKeputusan(putuskan());

  return keputusan.tujuan ? <Navigate to={keputusan.tujuan} replace /> : <Outlet />;
};

export default GerbangMasukLad;
