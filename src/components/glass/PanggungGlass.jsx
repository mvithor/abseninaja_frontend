import PropTypes from 'prop-types';
import { Box, useTheme } from '@mui/material';
import { GlassContext } from './glassContext';

/**
 * Panggung berlatar gradien tempat kartu kaca "mengambang". Latar dibuat dari satu elemen dengan beberapa
 * `radial-gradient` bertumpuk: tanpa elemen dekoratif tambahan, tanpa `filter: blur`, tanpa animasi. Itu sengaja:
 * latar yang bergerak di belakang elemen backdrop-filter memaksa blur dihitung ulang di setiap frame.
 *
 * Panggung juga menjadi satu-satunya tempat tema kontrol MUI di dalamnya diatur (tabel, input, Paper outlined,
 * pembagi), lewat selektor turunan. Dengan begitu halaman BK tidak perlu diubah satu per satu. Dialog, drawer,
 * dan menu dirender di portal (di luar panggung) sehingga tetap solid dan mudah dibaca.
 *
 * Opacity puncak gradien dibatasi 38% agar kontras teks di atas kaca tetap ≥ 4,5:1.
 */
const PanggungGlass = ({ children, penuh = false }) => {
  const gelap = useTheme().palette.mode === 'dark';
  const op = gelap ? 0.28 : 0.38;
  const garis = gelap ? 'rgba(255,255,255,0.12)' : 'rgba(110,122,170,0.20)';
  const isiKontrol = gelap ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.72)';

  return (
    <GlassContext.Provider value>
      <Box
        sx={{
          position: 'relative',
          // `penuh`: latar selebar layar untuk portal mobile (tanpa sudut membulat/bantalan). overflow tidak
          // disembunyikan supaya elemen `position: sticky` di dalamnya tetap menempel pada layar.
          ...(penuh ? { minHeight: '100dvh' } : { overflow: 'hidden', borderRadius: '28px', p: { xs: 2, md: 3 } }),
          background: [
            `radial-gradient(520px circle at 0% 0%, rgba(108,106,240,${op}), transparent 70%)`,
            `radial-gradient(560px circle at 100% 14%, rgba(176,124,245,${op}), transparent 70%)`,
            `radial-gradient(620px circle at 34% 100%, rgba(76,201,240,${op}), transparent 70%)`,
            `radial-gradient(380px circle at 94% 94%, rgba(255,158,196,${op * 0.8}), transparent 70%)`,
            gelap
              ? 'linear-gradient(135deg, #171C33 0%, #1C1840 55%, #10283A 100%)'
              : 'linear-gradient(135deg, #E9ECFF 0%, #F4EEFF 52%, #E6F6FF 100%)',
          ].join(', '),

          // ── Tema kontrol MUI di dalam panggung (tanpa blur; lihat aturan performa di glassGaya.js)
          // `:not(.MuiCard-root)`: ParentCard juga Paper outlined. Tanpa pengecualian ini selektor dua kelas di sini
          // mengalahkan permukaan kacanya (isi 88%) dan menurunkannya menjadi isi panel bersarang (55%).
          '& .MuiPaper-outlined:not(.MuiCard-root)': { backgroundColor: gelap ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.55)', borderColor: garis },
          '& .MuiDivider-root': { borderColor: garis },
          '& .MuiTableCell-root': { borderColor: garis },
          '& .MuiTableHead-root .MuiTableCell-root': { backgroundColor: gelap ? 'rgba(255,255,255,0.05)' : 'rgba(94,92,230,0.06)' },
          '& .MuiTableRow-hover:hover': { backgroundColor: gelap ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.78)' },
          '& .MuiTablePagination-root': { backgroundColor: 'transparent' },
          '& .MuiOutlinedInput-root': { backgroundColor: isiKontrol },
          '& .MuiOutlinedInput-notchedOutline': { borderColor: garis },
          '& .MuiTabs-root': { borderColor: garis },
        }}
      >
        {children}
      </Box>
    </GlassContext.Provider>
  );
};

PanggungGlass.propTypes = { children: PropTypes.node, penuh: PropTypes.bool };

export default PanggungGlass;
