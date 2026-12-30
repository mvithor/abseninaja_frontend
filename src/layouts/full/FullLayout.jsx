import { Fragment } from 'react';
import { styled, Container, Box, useTheme } from '@mui/material';
import { useSelector } from 'react-redux';
import { Outlet, useLocation } from 'react-router-dom';
import Header from './vertical/header/Header';
import HorizontalHeader from '../full/horizontal/header/Header';
import Sidebar from './vertical/sidebar/Sidebar';
import Customizer from './shared/customizer/Customizer';
import Navigation from './horizontal/navbar/Navbar';
import useKonteks from 'src/hooks/useKonteks';
import usePemantauPortal from 'src/hooks/usePemantauPortal';
import useGenerasiSesi from 'src/hooks/useGenerasiSesi';
import PenyediaPemilih from 'src/components/forms/pemilih/PenyediaPemilih';
import KerangkaAdmin from 'src/layouts/admin-sekolah/KerangkaAdmin';
import KerangkaKantin from 'src/layouts/admin-kantin/KerangkaKantin';
import KerangkaKepsek from 'src/layouts/kepala-sekolah/KerangkaKepsek';
import KerangkaGuru from 'src/layouts/guru-sekolah/KerangkaGuru';
import KerangkaPresensi from 'src/layouts/guru-sekolah/KerangkaPresensi';
import KerangkaPegawai from 'src/layouts/guru-sekolah/KerangkaPegawai';
import KerangkaWaka from 'src/layouts/waka-kurikulum/KerangkaWaka';
import KerangkaBk from 'src/layouts/guru-bk/KerangkaBk';
import pilihKerangka from './pilihKerangka';
import { peranDirapikan, pilihTampilan } from '../../store/customizer/tampilanPeran.js';

const MainWrapper = styled('div')(() => ({
  display: 'flex',
  minHeight: '100vh',
  width: '100%',
}));

const PageWrapper = styled('div')(({ theme }) => ({
  display: 'flex',
  flexGrow: 1,
  flexDirection: 'column',
  zIndex: 1,
  width: '100%',
  // Anak flex: tanpa minWidth 0, konten selebar teks tanpa pemotongan (mis. nama sekolah panjang) melebarkan halaman
  // melewati layar dan memunculkan gulir mendatar.
  minWidth: 0,
  backgroundColor: theme.palette.background.default,
  paddingTop: '0px', // Kurangi padding agar tidak terlalu turun
}));


const FullLayout = () => {
  const customizer = useSelector(pilihTampilan);
  // Admin kantin dan Super Admin tanpa panel pengaturan tampilan.
  const tanpaPanel = useSelector((state) => peranDirapikan(state.user?.role));
  const theme = useTheme();
  // Menyegarkan persona dari server agar pemberian/pencabutan berlaku tanpa login ulang.
  useKonteks();
  // Perpindahan portal lewat rute apa pun (Back/Forward, tautan) membuang cache privat portal asal.
  usePemantauPortal();
  // Lingkup otorisasi berubah (sekolah atau persona) sementara halaman terbuka: halaman dipasang ulang, jadi nama murid lama dan
  // state lokal tidak tampil selama GET baru berjalan.
  const generasiSesi = useGenerasiSesi();
  const { pathname } = useLocation();
  const kerangka = useSelector((state) => pilihKerangka(pathname, state.user));

  // Semua pemakai pemilih tanggal/jam ada di bawah rute dasbor; penyedia tidak dimuat halaman publik.
  const halaman = (
    <PenyediaPemilih>
      <Fragment key={generasiSesi}>
        <Outlet />
      </Fragment>
    </PenyediaPemilih>
  );

  // Kerangka baru menurut alamat dan akun (pilihKerangka); peran dan rute lain lewat jalur di bawah.
  if (kerangka === 'admin') return <KerangkaAdmin halaman={halaman} />;
  if (kerangka === 'kantin') return <KerangkaKantin halaman={halaman} />;
  if (kerangka === 'kepsek') return <KerangkaKepsek halaman={halaman} />;
  if (kerangka === 'guru') return <KerangkaGuru halaman={halaman} />;
  if (kerangka === 'presensi') return <KerangkaPresensi halaman={halaman} />;
  if (kerangka === 'pegawai') return <KerangkaPegawai halaman={halaman} />;
  if (kerangka === 'waka') return <KerangkaWaka halaman={halaman} />;
  if (kerangka === 'bk') return <KerangkaBk halaman={halaman} />;

  return (
    <MainWrapper
      className={customizer.activeMode === 'dark' ? 'darkbg mainwrapper' : 'mainwrapper'}
    >
      {/* Sidebar */}
      {!customizer.isHorizontal && <Sidebar />}
      {/* Main Wrapper */}
      <PageWrapper
        className="page-wrapper"
        sx={{
          ...(customizer.isCollapse && {
            [theme.breakpoints.up('lg')]: { ml: `${customizer.MiniSidebarWidth}px` },
          }),
        }}
      >
        {/* Header */}
        {customizer.isHorizontal ? <HorizontalHeader /> : <Header />}
        {/* Navigation untuk horizontal mode */}
        {customizer.isHorizontal && <Navigation />}
        <Container
          sx={{
            maxWidth: customizer.isLayout === 'boxed' ? 'lg' : '100%!important',
            marginTop: '5px', // Tambahkan margin agar konten ada jarak
          }}
        >
          <Box
            sx={{
              minHeight: 'calc(100vh - 200px)', // Sesuaikan tinggi agar tidak terlalu pendek
              mt: 3, // Beri margin top untuk menambah jarak antar elemen
            }}
          >
            {halaman}
          </Box>
        </Container>
        {!tanpaPanel && <Customizer />}
      </PageWrapper>
    </MainWrapper>
  );
};

export default FullLayout;
