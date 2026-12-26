// Laci kanan rincian pengaduan (rancangan .ad-dr): papan tetap terasa di belakangnya.
import PropTypes from 'prop-types';
import { Box, ButtonBase, Drawer, useTheme } from '@mui/material';
import { IconX } from '@tabler/icons-react';
import { FONT_ISI, FONT_JUDUL, PONSEL_BK, RADIUS, useToken } from '../../tampilan/tokenBk';

// Fokus pindah ke judul begitu laci terpasang (Drawer tidak menjalankan transisi masuk saat pertama kali terbuka) dan
// setiap tampilannya berganti; isi laci mulai lagi dari atas.
const fokuskan = (el) => {
  el?.closest('.MuiDrawer-paper')?.scrollTo(0, 0);
  el?.focus({ preventScroll: true });
};

// `sibuk`: kiriman sedang berjalan, laci tidak bisa ditutup. `tahanLatar`: ada ketikan, klik latar tidak menutup laci.
const LaciPengaduan = ({ kode, judul, kabar, sibuk = false, tahanLatar = false, onTutup, children }) => {
  const t = useToken();
  const theme = useTheme();
  return (
    <Drawer
      open
      anchor="right"
      onClose={(_e, alasan) => {
        if (sibuk || (tahanLatar && alasan === 'backdropClick')) return;
        onTutup();
      }}
      transitionDuration={theme.admin?.kurangiGerak ? 0 : 160}
      // Toast aksi di laci tetap tampil di atasnya (lihat umum/lapisan.js).
      data-toast-tetap="true"
      slotProps={{
        paper: {
          'aria-label': `Detail pengaduan ${kode || ''}`.trim(),
          role: 'dialog',
          sx: {
            width: 'min(480px, 100%)',
            borderLeft: `1px solid ${t.garis}`,
            borderRadius: 0,
            boxShadow: 'none',
            bgcolor: t.kertas,
            color: t.t9,
            font: `400 14px/1.6 ${FONT_ISI}`,
          },
        },
      }}
    >
      <Box
        sx={{
          position: 'sticky',
          top: 0,
          zIndex: 2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          p: '12px 12px 12px 24px',
          borderBottom: `1px solid ${t.garis}`,
          borderRadius: '0px',
          bgcolor: t.kertas,
          [PONSEL_BK]: { pl: '16px' },
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Box component="small" sx={{ display: 'block', minHeight: 20, fontSize: 13, lineHeight: 1.5, color: t.t5 }}>{kode}</Box>
          <Box component="h2" key={judul} ref={fokuskan} tabIndex={-1} sx={{ m: 0, font: `600 16px/1.5 ${FONT_JUDUL}`, color: t.t9, outline: 0 }}>
            {judul}
          </Box>
        </Box>
        <ButtonBase
          aria-label="Tutup laci"
          onClick={onTutup}
          disabled={sibuk}
          sx={{ flex: '0 0 44px', width: 44, height: 44, borderRadius: `${RADIUS}px`, color: t.t7, '&:hover': { bgcolor: t.kabut }, '&.Mui-disabled': { opacity: 0.55 } }}
        >
          <IconX size={18} aria-hidden="true" />
        </ButtonBase>
      </Box>
      <Box role="status" sx={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' }}>
        {kabar}
      </Box>
      <Box sx={{ p: '24px 24px 32px', borderRadius: '0px', [PONSEL_BK]: { p: '20px 16px 28px' } }}>{children}</Box>
    </Drawer>
  );
};

LaciPengaduan.propTypes = {
  kode: PropTypes.string,
  judul: PropTypes.string.isRequired,
  kabar: PropTypes.string,
  sibuk: PropTypes.bool,
  tahanLatar: PropTypes.bool,
  onTutup: PropTypes.func.isRequired,
  children: PropTypes.node,
};

export default LaciPengaduan;
