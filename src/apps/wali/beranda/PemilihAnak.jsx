import PropTypes from 'prop-types';
import { Box, ButtonBase, Typography } from '@mui/material';
import AvatarInisial from 'src/components/dashboard-guru-bk/AvatarInisial';
import { permukaanDasborRingan } from 'src/components/glass/gayaDasbor';

// Pilihan anak (hanya tampil bila wali punya lebih dari satu anak). Geser ke samping di layar sempit.
const PemilihAnak = ({ daftar, terpilih, onPilih }) => (
  <Box
    role="radiogroup"
    aria-label="Pilih anak"
    sx={(theme) => ({
      ...permukaanDasborRingan(theme),
      display: 'flex',
      gap: 0.5,
      p: 0.75,
      borderRadius: '999px',
      overflowX: 'auto',
      scrollSnapType: 'x proximity',
      '&::-webkit-scrollbar': { display: 'none' },
    })}
  >
    {daftar.map((a) => {
      const aktif = a.id === terpilih;
      return (
        <ButtonBase
          key={a.id}
          role="radio"
          aria-checked={aktif}
          onClick={() => onPilih(a.id)}
          sx={(theme) => ({
            flex: '0 0 auto',
            scrollSnapAlign: 'start',
            display: 'flex',
            alignItems: 'center',
            gap: 1.25,
            minHeight: 56,
            pl: 0.75,
            pr: 2,
            borderRadius: '999px',
            textAlign: 'left',
            // Gaya referensi: pilihan aktif = pil putih berbayang, lainnya transparan.
            bgcolor: aktif ? (theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.14)' : '#fff') : 'transparent',
            boxShadow: aktif && theme.palette.mode !== 'dark' ? '0 4px 14px rgba(76,84,180,0.16)' : 'none',
            color: aktif ? theme.palette.text.primary : theme.palette.text.secondary,
            transition: 'background-color .2s, box-shadow .2s, color .2s',
            '&:focus-visible': { outline: `3px solid ${theme.palette.primary.light}`, outlineOffset: 2 },
          })}
        >
          <AvatarInisial nama={a.nama} />
          <Box>
            <Typography sx={{ fontWeight: aktif ? 700 : 600, fontSize: 15, lineHeight: 1.25, color: 'inherit' }}>{a.nama.split(' ')[0]}</Typography>
            <Typography sx={{ fontSize: 13, lineHeight: 1.25, color: 'inherit', opacity: 0.85 }}>
              {/* kelas bisa null bila siswa belum punya kelas (PRD Integrasi API §4.1) */}
              {a.kelas?.nama || 'Belum ada kelas'} · {a.bagian_lengkap}/{a.total_bagian}
            </Typography>
          </Box>
        </ButtonBase>
      );
    })}
  </Box>
);

PemilihAnak.propTypes = {
  daftar: PropTypes.array.isRequired,
  terpilih: PropTypes.string,
  onPilih: PropTypes.func.isRequired,
};

export default PemilihAnak;
