import PropTypes from 'prop-types';
import { Box, ButtonBase, Typography } from '@mui/material';
import { IconArrowUpRight, IconCheck } from '@tabler/icons-react';
import { masukBertahap } from 'src/components/glass/glassGaya';
import { permukaanDasborRingan, ubinIkon } from 'src/components/glass/gayaDasbor';

// Satu baris bagian: seluruh kartu adalah tombol besar (≥76px). Status dibaca lewat ikon + teks, bukan warna saja.
const KartuBagian = ({ ikon, aksen, judul, ringkas, tanya, lengkap, perluDiperbarui, adaDraf, tunda, onBuka }) => {
  const Ikon = ikon;
  return (
  <ButtonBase
    onClick={onBuka}
    aria-label={`${judul}. ${lengkap ? 'Sudah lengkap' : perluDiperbarui ? 'Perlu diperbarui' : 'Belum diisi'}. ${lengkap ? ringkas : tanya}`}
    sx={(theme) => ({
      display: 'flex',
      alignItems: 'center',
      gap: 1.75,
      width: '100%',
      minHeight: 80,
      p: 2,
      textAlign: 'left',
      ...permukaanDasborRingan(theme),
      borderRadius: '24px',
      ...(lengkap && { borderColor: `${aksen}66` }),
      transition: 'transform .15s ease, box-shadow .15s ease',
      '&:active': { transform: 'scale(0.985)' },
      '&:focus-visible': { outline: `3px solid ${aksen}`, outlineOffset: 2 },
      ...masukBertahap(tunda),
    })}
  >
    <Box aria-hidden sx={(theme) => ubinIkon(theme, aksen, 52)}>
      <Ikon size={28} stroke={1.6} />
    </Box>
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography sx={{ fontWeight: 600, fontSize: 16, lineHeight: 1.3 }}>{judul}</Typography>
      <Typography sx={{ fontSize: 14, lineHeight: 1.4, mt: 0.25, color: 'text.secondary' }}>{lengkap ? ringkas : tanya}</Typography>
      {perluDiperbarui && !lengkap && (
        <Typography sx={{ fontSize: 13, fontWeight: 600, mt: 0.5, color: 'text.primary' }}>Perlu diperbarui: ada pertanyaan baru atau jawaban yang belum sesuai</Typography>
      )}
      {adaDraf && !lengkap && !perluDiperbarui && (
        <Typography sx={{ fontSize: 13, fontWeight: 600, mt: 0.5, color: 'text.primary' }}>Ada isian yang belum disimpan</Typography>
      )}
    </Box>
    {lengkap ? (
      <Box aria-hidden sx={{ width: 30, height: 30, borderRadius: '50%', display: 'grid', placeItems: 'center', bgcolor: 'success.dark', color: '#fff', flexShrink: 0 }}>
        <IconCheck size={18} stroke={3} />
      </Box>
    ) : (
      <Box
        aria-hidden
        sx={(theme) => ({
          width: 36,
          height: 36,
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          flexShrink: 0,
          color: 'text.primary',
          bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.08)' : '#fff',
          boxShadow: theme.palette.mode === 'dark' ? 'none' : '0 3px 10px rgba(76,84,180,0.12)',
        })}
      >
        <IconArrowUpRight size={18} stroke={1.7} />
      </Box>
    )}
  </ButtonBase>
  );
};

KartuBagian.propTypes = {
  ikon: PropTypes.elementType.isRequired,
  aksen: PropTypes.string.isRequired,
  judul: PropTypes.string.isRequired,
  ringkas: PropTypes.string,
  tanya: PropTypes.string.isRequired,
  lengkap: PropTypes.bool,
  perluDiperbarui: PropTypes.bool,
  adaDraf: PropTypes.bool,
  tunda: PropTypes.number,
  onBuka: PropTypes.func.isRequired,
};

export default KartuBagian;
