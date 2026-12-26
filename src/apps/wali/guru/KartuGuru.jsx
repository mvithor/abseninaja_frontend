import PropTypes from 'prop-types';
import { Box, Button, ButtonBase, Typography } from '@mui/material';
import { IconChevronRight, IconClock, IconUser } from '@tabler/icons-react';
import { HURUF_ISI, HURUF_JUDUL, warnaDesain } from 'src/apps/wali/pantau/warna';
import { STATUS_LATAR, STATUS_TEKS } from 'src/theme/admin/token';
import { NADA } from './warnaGuru';
import { inisialOrang, mapelDiKelas, nada, peran } from './dataGuru';

export const Sampul = ({ warna, sx }) => (
  <Box component="span" aria-hidden sx={{ display: 'block', overflow: 'hidden', bgcolor: warna, ...sx }}>
    <Box component="svg" viewBox="0 0 320 90" preserveAspectRatio="xMidYMid slice" sx={{ display: 'block', width: '100%', height: '100%', borderRadius: 0 }}>
      <circle cx="276" cy="6" r="62" fill="#fff" opacity=".10" />
      <circle cx="276" cy="6" r="34" fill="#fff" opacity=".10" />
      <path d="M0 74c54-24 100-24 156-6s106 18 164-12v34H0z" fill="#fff" opacity=".12" />
    </Box>
  </Box>
);
Sampul.propTypes = { warna: PropTypes.string, sx: PropTypes.object };

export const AvatarOrang = ({ orang, ukuran, sx }) => {
  const [, teks, latar] = NADA[nada(orang.id)];
  return (
    <Box
      component="span"
      aria-hidden
      sx={[
        {
          display: 'inline-flex', flexShrink: 0, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', width: ukuran, height: ukuran, boxSizing: 'border-box',
          borderRadius: ukuran > 70 ? '28px' : '22px', bgcolor: latar, color: teks, fontFamily: HURUF_JUDUL, fontWeight: 600, fontSize: ukuran > 70 ? 26 : 20, lineHeight: 1,
        },
        sx,
      ]}
    >
      {orang.url ? <Box component="img" src={orang.url} alt="" sx={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : inisialOrang(orang.nama)}
    </Box>
  );
};
AvatarOrang.propTypes = { orang: PropTypes.object.isRequired, ukuran: PropTypes.number.isRequired, sx: PropTypes.oneOfType([PropTypes.func, PropTypes.object]) };

// Cincin warna kartu di sekeliling avatar yang menimpa sampul.
const tepiKertas = (theme) => ({ border: `4px solid ${warnaDesain(theme).kertas}`, position: 'relative', zIndex: 1 });

/** Kartu utama wali kelas anak, atau kotak bergaris putus bila sekolah belum menetapkannya. */
export const KartuWaliKelas = ({ orang, kelas, panggil, onBuka }) => {
  if (!orang) {
    return (
      <Box
        sx={(theme) => {
          const w = warnaDesain(theme);
          return { display: 'flex', alignItems: 'center', gap: '16px', p: '20px', borderRadius: '16px', bgcolor: w.kertas, border: `1px dashed ${w.garisKontrol}`, fontFamily: HURUF_ISI };
        }}
      >
        <Box aria-hidden component="span" sx={(theme) => ({ display: 'flex', flexShrink: 0, alignItems: 'center', justifyContent: 'center', width: 48, height: 48, borderRadius: '14px', bgcolor: warnaDesain(theme).kabut, color: warnaDesain(theme).redup })}>
          <IconUser size={22} />
        </Box>
        <Box>
          <Typography sx={{ fontWeight: 600, fontSize: 15 }}>Wali kelas {kelas} belum ditentukan</Typography>
          <Typography sx={(theme) => ({ fontSize: 13, color: warnaDesain(theme).redup })}>Namanya muncul di sini setelah sekolah menetapkannya.</Typography>
        </Box>
      </Box>
    );
  }
  const [warna, teks] = NADA[nada(orang.id)];
  const mapel = mapelDiKelas(orang, kelas);
  return (
    <Box
      component="section"
      aria-label={`Wali kelas ${kelas}`}
      sx={(theme) => {
        const w = warnaDesain(theme);
        return { border: `1px solid ${w.garis}`, borderRadius: '16px', overflow: 'hidden', bgcolor: w.kertas, fontFamily: HURUF_ISI };
      }}
    >
      <Sampul warna={warna} sx={{ height: 92 }} />
      <Box sx={{ display: 'flex', flexWrap: { xs: 'wrap', sm: 'nowrap' }, alignItems: 'flex-start', gap: { xs: '12px 14px', sm: '20px' }, p: { xs: '0 16px 18px', sm: '0 24px 22px' } }}>
        <AvatarOrang orang={orang} ukuran={84} sx={(theme) => ({ ...tepiKertas(theme), mt: '-34px' })} />
        <Box sx={{ flex: { xs: '1 1 100%', sm: '1 1 0' }, minWidth: 0, pt: { xs: 0, sm: '14px' }, '@media (min-width:421px) and (max-width:599px)': { flex: '1 1 0', pt: '10px' } }}>
          <Typography sx={(theme) => ({ fontWeight: 600, fontSize: 13, color: theme.palette.mode === 'dark' ? warnaDesain(theme).merekTeks : teks })}>Wali kelas {kelas}</Typography>
          <Typography component="h2" sx={{ fontFamily: HURUF_JUDUL, fontWeight: 600, fontSize: 20, lineHeight: 1.5, my: '2px', overflowWrap: 'anywhere' }}>{orang.nama}</Typography>
          <Typography sx={(theme) => ({ fontSize: 13, lineHeight: 1.75, color: warnaDesain(theme).redup })}>
            Pendamping utama {panggil} di sekolah{mapel.length ? `, mengajar ${mapel.join(', ')}` : ''}
          </Typography>
        </Box>
        <Button
          onClick={() => onBuka(orang.id)}
          endIcon={<IconChevronRight size={18} />}
          sx={(theme) => {
            const w = warnaDesain(theme);
            return {
              alignSelf: 'center', mt: { xs: '4px', sm: '14px' }, flex: { xs: '1 1 100%', sm: '0 0 auto' }, minHeight: 44, pl: '18px', pr: '14px',
              borderRadius: '12px', bgcolor: w.merek100, color: w.merekTeks, fontWeight: 600, fontSize: 14, '&:hover': { bgcolor: w.merek100, color: w.merekTeks },
            };
          }}
        >
          Lihat profil
        </Button>
      </Box>
    </Box>
  );
};
KartuWaliKelas.propTypes = { orang: PropTypes.object, kelas: PropTypes.string.isRequired, panggil: PropTypes.string.isRequired, onBuka: PropTypes.func.isRequired };

export const Tag = ({ children, hadir }) => (
  <Box
    component="span"
    sx={(theme) => {
      const w = warnaDesain(theme);
      const terang = theme.palette.mode !== 'dark';
      return {
        display: 'inline-flex', alignItems: 'center', gap: '5px', height: 24, px: '8px', borderRadius: '6px', fontWeight: 600, fontSize: 12, lineHeight: 1, whiteSpace: 'nowrap',
        bgcolor: hadir ? (terang ? STATUS_LATAR.hadir : w.merek100) : w.kabut, color: hadir ? (terang ? STATUS_TEKS.hadir : w.merekTeks) : w.teksKuat,
      };
    }}
  >
    {children}
  </Box>
);
Tag.propTypes = { children: PropTypes.node, hadir: PropTypes.bool };

/** Satu orang di daftar. Pada saringan anak, perannya mapel di kelas anak dan kakinya jam hari ini. */
export const KartuOrang = ({ orang, saring, kelas, jam, onBuka }) => {
  const untukAnak = saring === 'anak';
  const keterangan = untukAnak
    ? mapelDiKelas(orang, kelas).join(', ') || 'Wali kelas'
    : peran(orang).filter((t) => !t.startsWith('Wali kelas')).join(', ') || 'Guru';
  return (
    <Box component="li" sx={{ display: 'flex', minWidth: 0 }}>
      <ButtonBase
        onClick={() => onBuka(orang.id)}
        sx={(theme) => {
          const w = warnaDesain(theme);
          return {
            flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-start', minWidth: 0, pb: '16px', borderRadius: '16px',
            overflow: 'hidden', border: `1px solid ${w.garis}`, bgcolor: w.kertas, color: w.teks, textAlign: 'center', fontFamily: HURUF_ISI,
            '&:hover': { borderColor: w.merek }, '&.Mui-focusVisible': { outline: `2px solid ${w.merek}`, outlineOffset: 2 },
          };
        }}
      >
        <Sampul warna={NADA[nada(orang.id)][0]} sx={{ alignSelf: 'stretch', height: 62, flexShrink: 0 }} />
        <AvatarOrang orang={orang} ukuran={64} sx={(theme) => ({ ...tepiKertas(theme), mt: '-30px' })} />
        <Typography component="b" sx={{ mt: '10px', px: { xs: '8px', sm: '14px' }, fontFamily: HURUF_JUDUL, fontWeight: 600, fontSize: 14, lineHeight: 1.6, overflowWrap: 'anywhere' }}>{orang.nama}</Typography>
        <Typography component="span" sx={(theme) => ({ mt: '2px', px: { xs: '8px', sm: '14px' }, fontSize: 13, lineHeight: 1.65, color: warnaDesain(theme).redup })}>{keterangan}</Typography>
        <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '6px', mt: 'auto', pt: '12px', px: '10px', minHeight: 36 }}>
          {untukAnak && jam.length > 0 && (
            <Tag hadir>
              <IconClock size={14} aria-hidden />
              Hari ini {jam[0].mulai}
            </Tag>
          )}
          {!untukAnak && orang.wk.length > 0 && <Tag>Wali {orang.wk.join(', ')}</Tag>}
        </Box>
      </ButtonBase>
    </Box>
  );
};
KartuOrang.propTypes = { orang: PropTypes.object.isRequired, saring: PropTypes.string.isRequired, kelas: PropTypes.string, jam: PropTypes.array.isRequired, onBuka: PropTypes.func.isRequired };
