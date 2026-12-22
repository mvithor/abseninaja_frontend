// Daftar cerita Panduan alur, satu bagian per peran. Warna dan huruf dari tema desain admin (`theme.admin`).
import PropTypes from 'prop-types';
import { Box, ButtonBase, CircularProgress, Typography } from '@mui/material';
import { IconCheck } from '@tabler/icons-react';

const gayaButir = (theme) => ({
  display: 'block',
  width: '100%',
  boxSizing: 'border-box',
  textAlign: 'left',
  fontFamily: theme.typography.fontFamily,
  color: theme.admin.warna.tinta900,
  padding: '12px 14px',
  border: `1px solid ${theme.admin.warna.garis}`,
  // `&&`: menang atas radius global `.MuiBox-root` pada cerita tanpa tautan.
  '&&': { borderRadius: `${theme.shape.borderRadius}px` },
  overflowWrap: 'anywhere',
});

const gayaTombol = (theme) => ({
  ...gayaButir(theme),
  '&:hover': { backgroundColor: theme.admin.warna.kabut, borderColor: theme.admin.warna.utama },
  '&[aria-disabled="true"]': { cursor: 'default' },
  '&.Mui-focusVisible': { outline: `2px solid ${theme.admin.warna.fokus}`, outlineOffset: 2 },
});

const IsiButir = ({ butir, dibuka, sedang }) => (
  <>
    <Typography component="span" variant="subtitle1" sx={{ display: 'block', fontWeight: 600, lineHeight: 1.35 }}>
      {butir.judul}
    </Typography>
    {butir.ringkas && (
      <Typography component="span" variant="body2" sx={{ display: 'block', mt: 0.5, color: (t) => t.admin.warna.tinta700 }}>
        {butir.ringkas}
      </Typography>
    )}
    <Box
      component="span"
      sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1.5, rowGap: 0.5, mt: 0.75, color: (t) => t.admin.warna.tinta500 }}
    >
      {butir.tanggal && <Typography component="span" variant="caption">{butir.tanggal}</Typography>}
      {butir.menu && <Typography component="span" variant="caption">{`Menu: ${butir.menu}`}</Typography>}
      {sedang && (
        <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
          <CircularProgress size={14} aria-hidden="true" />
          <Typography component="span" variant="caption">Membuka...</Typography>
        </Box>
      )}
      {!sedang && dibuka && (
        <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
          <Box component="span" sx={{ display: 'inline-flex', color: (t) => t.admin.status.sakit }}>
            <IconCheck size={16} stroke={2.5} aria-hidden="true" />
          </Box>
          <Typography component="span" variant="caption" sx={{ fontWeight: 600 }}>Sudah dibuka</Typography>
        </Box>
      )}
    </Box>
  </>
);

IsiButir.propTypes = {
  butir: PropTypes.object.isRequired,
  dibuka: PropTypes.bool.isRequired,
  sedang: PropTypes.bool.isRequired,
};

const DaftarCerita = ({ kelompok, dibuka, sedang, onPilih, idDasar }) => kelompok.map((bagian, i) => {
  const idJudul = `${idDasar}-peran-${i}`;
  return (
    <Box component="section" key={bagian.peran} aria-labelledby={idJudul} sx={{ mt: i ? 3 : 0 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, mb: 1 }}>
        <Typography id={idJudul} component="h3" variant="h6" sx={{ m: 0 }}>{bagian.label}</Typography>
        {bagian.aktif && (
          <Typography
            component="span"
            variant="overline"
            sx={{
              px: 1,
              lineHeight: 1.8,
              borderRadius: '6px',
              backgroundColor: (t) => t.admin.warna.aktifLatar,
              color: (t) => t.admin.warna.aktifTeks,
            }}
          >
            Peran aktif
          </Typography>
        )}
      </Box>
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1 }}>
        {bagian.cerita.map((butir, n) => {
          const isi = <IsiButir butir={butir} dibuka={dibuka.has(butir.kunci)} sedang={sedang === butir.kunci} />;
          return (
            // Kunci ikut memakai urutan: id kembar dari data tidak boleh membuat baris tertukar.
            <li key={`${butir.kunci}#${n}`}>
              {butir.bisaDibuka ? (
                <ButtonBase type="button" sx={gayaTombol} aria-disabled={sedang !== null} onClick={() => onPilih(butir)}>
                  {isi}
                </ButtonBase>
              ) : (
                <Box sx={gayaButir}>{isi}</Box>
              )}
            </li>
          );
        })}
      </Box>
    </Box>
  );
});

DaftarCerita.propTypes = {
  kelompok: PropTypes.arrayOf(PropTypes.object).isRequired,
  dibuka: PropTypes.instanceOf(Set).isRequired,
  sedang: PropTypes.string,
  onPilih: PropTypes.func.isRequired,
  idDasar: PropTypes.string.isRequired,
};

export default DaftarCerita;
