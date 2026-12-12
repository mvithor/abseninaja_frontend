import PropTypes from 'prop-types';
import { Box, ButtonBase, Typography } from '@mui/material';
import { IconAlertOctagon } from '@tabler/icons-react';
import { permukaanKacaRingan } from 'src/components/glass/glassGaya';
import { permukaanGlassPil } from 'src/components/glass/gayaDasbor';
import { useGlass } from 'src/components/glass/glassContext';

// Lencana jumlah pengaduan darurat (pil). Satu-satunya teks 12px di dashboard.
const LencanaDarurat = ({ jumlah, aktif, ringkas = false }) => (
  <Box
    component="span"
    sx={(theme) => ({
      display: 'inline-flex',
      alignItems: 'center',
      gap: 0.5,
      height: 22,
      px: 1,
      borderRadius: 999,
      fontSize: '0.75rem',
      lineHeight: '16px',
      fontWeight: 600,
      whiteSpace: 'nowrap',
      flexShrink: 0,
      bgcolor: aktif ? 'background.paper' : theme.palette.error.strong,
      color: aktif ? 'error.dark' : theme.custom.onErrorStrong,
    })}
  >
    <IconAlertOctagon size={14} />
    {ringkas ? jumlah : `${jumlah} darurat`}
  </Box>
);

LencanaDarurat.propTypes = { jumlah: PropTypes.number.isRequired, aktif: PropTypes.bool, ringkas: PropTypes.bool };

// SectionSwitcher: navigasi antar tiga bagian dashboard. Satu bagian tampil dalam satu waktu.
// Desktop: tombol 64px (kotak ikon, judul, keterangan). < 900px keterangan disembunyikan.
// < 600px: 3 segmen tetap (ikon + label pendek), tidak bergulir, supaya lencana darurat tetap terlihat.
// `penanda`: { [kode]: jumlah pengaduan darurat aktif }.
// Gaya referensi (di panggung kaca): bilah pil seperti menu atas referensi. Tab aktif = pil putih berbayang.
const PemilihBagianPil = ({ bagianList, value, onChange, penanda }) => (
  <Box
    role="tablist"
    aria-label="Bagian dashboard"
    sx={(theme) => ({
      ...permukaanGlassPil(theme),
      display: 'grid',
      gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
      gap: 0.5,
      p: 0.75,
      mb: 3,
      width: { xs: '100%', md: 'fit-content' },
      minWidth: { md: 640 },
    })}
  >
    {bagianList.map((b) => {
      const Icon = b.icon;
      const aktif = b.kode === value;
      const jumlah = penanda[b.kode] || 0;
      return (
        <ButtonBase
          key={b.kode}
          role="tab"
          aria-selected={aktif}
          aria-label={jumlah ? `${b.label}, ${jumlah} pengaduan darurat` : b.label}
          title={b.keterangan}
          onClick={() => onChange(b.kode)}
          sx={(theme) => ({
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 1,
            minHeight: 48,
            px: { xs: 1, sm: 2.5 },
            borderRadius: '999px',
            fontSize: '0.9375rem',
            fontWeight: aktif ? 600 : 500,
            color: aktif ? 'text.primary' : 'text.secondary',
            bgcolor: aktif ? (theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.14)' : '#fff') : 'transparent',
            boxShadow: aktif && theme.palette.mode !== 'dark' ? '0 4px 14px rgba(76,84,180,0.14)' : 'none',
            transition: 'background-color .2s, color .2s, box-shadow .2s',
            '&:hover': { color: 'text.primary' },
            '&.Mui-focusVisible': { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
          })}
        >
          <Box component="span" aria-hidden sx={{ display: { xs: 'none', sm: 'inline-flex' } }}>
            <Icon size={18} stroke={1.7} />
          </Box>
          <Box component="span" sx={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>{b.label}</Box>
            <Box component="span" sx={{ display: { xs: 'inline', sm: 'none' } }}>{b.pendek}</Box>
          </Box>
          {jumlah > 0 && <LencanaDarurat jumlah={jumlah} ringkas />}
        </ButtonBase>
      );
    })}
  </Box>
);

PemilihBagianPil.propTypes = {
  bagianList: PropTypes.array.isRequired,
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  penanda: PropTypes.objectOf(PropTypes.number),
};

const PemilihBagianDashboard = ({ bagianList, value, onChange, penanda = {} }) => {
  const glass = useGlass();
  if (glass) return <PemilihBagianPil bagianList={bagianList} value={value} onChange={onChange} penanda={penanda} />;
  return (
  <Box
    role="tablist"
    aria-label="Bagian dashboard"
    sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: { xs: 0.75, sm: 2 }, mb: 3 }}
  >
    {bagianList.map((b) => {
      const Icon = b.icon;
      const aktif = b.kode === value;
      const jumlah = penanda[b.kode] || 0;
      return (
        <ButtonBase
          key={b.kode}
          role="tab"
          aria-selected={aktif}
          aria-label={jumlah ? `${b.label}, ${jumlah} pengaduan darurat` : b.label}
          onClick={() => onChange(b.kode)}
          sx={(theme) => ({
            position: 'relative',
            display: 'flex',
            flexDirection: { xs: 'column', sm: 'row' },
            alignItems: 'center',
            justifyContent: { xs: 'center', sm: 'flex-start' },
            gap: { xs: 0.5, sm: 1.5 },
            minHeight: { xs: 64, sm: 56, md: 64 },
            py: { xs: 1, sm: 1.5 },
            px: { xs: 0.5, sm: 1.75 },
            textAlign: { xs: 'center', sm: 'left' },
            borderRadius: `${theme.shape.borderRadius}px`,
            border: 1,
            borderColor: aktif ? 'primary.main' : 'divider',
            bgcolor: aktif ? 'primary.main' : 'background.paper',
            color: aktif ? 'primary.contrastText' : 'text.primary',
            transition: 'background-color .15s, border-color .15s',
            '&:hover': { borderColor: 'primary.main' },
            // Gaya kaca: tab tidak aktif = permukaan kaca; aktif = gradien ungu pekat (teks putih ≥ 4,5:1) + cahaya.
            ...(glass && {
              borderRadius: '16px',
              transition: 'transform .25s cubic-bezier(.2,.8,.2,1), box-shadow .25s, border-color .25s',
              ...(aktif
                ? {
                    background: 'linear-gradient(135deg, #6563E8 0%, #4A48C8 100%)',
                    border: '1px solid rgba(255,255,255,0.35)',
                    boxShadow: '0 14px 30px rgba(94,92,230,0.40), inset 0 1px 0 rgba(255,255,255,0.28)',
                  }
                : permukaanKacaRingan(theme)),
              '&:hover': {
                transform: 'translateY(-2px)',
                borderColor: aktif ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,1)',
              },
            }),
            '&.Mui-focusVisible': { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
          })}
        >
          <Box
            aria-hidden
            sx={(theme) => ({
              width: { xs: 30, sm: 38 },
              height: { xs: 30, sm: 38 },
              flexShrink: 0,
              borderRadius: `${theme.custom.radiusSm}px`,
              display: 'grid',
              placeItems: 'center',
              bgcolor: aktif ? 'rgba(255,255,255,0.18)' : 'primary.light',
              color: aktif ? 'primary.contrastText' : 'primary.main',
            })}
          >
            <Icon size={20} />
          </Box>

          {/* Desktop & tablet: judul + keterangan */}
          <Box sx={{ flex: 1, minWidth: 0, display: { xs: 'none', sm: 'block' } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Typography component="span" sx={{ fontSize: '0.9375rem', lineHeight: '21px', fontWeight: 600, color: 'inherit' }}>
                {b.label}
              </Typography>
              {jumlah > 0 && <LencanaDarurat jumlah={jumlah} aktif={aktif} />}
            </Box>
            <Typography
              component="span"
              sx={{
                display: { sm: 'none', md: 'block' },
                fontSize: '0.8125rem',
                lineHeight: '18px',
                color: 'inherit',
                opacity: aktif ? 0.88 : 1,
                ...(aktif ? {} : { color: 'text.secondary' }),
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {b.keterangan}
            </Typography>
          </Box>

          {/* Ponsel: label pendek + lencana di pojok */}
          <Typography
            component="span"
            sx={{ display: { xs: 'block', sm: 'none' }, fontSize: '0.8125rem', lineHeight: '18px', fontWeight: 600, color: 'inherit' }}
          >
            {b.pendek}
          </Typography>
          {jumlah > 0 && (
            <Box sx={{ display: { xs: 'inline-flex', sm: 'none' }, position: 'absolute', top: 6, right: 6 }}>
              <LencanaDarurat jumlah={jumlah} aktif={aktif} ringkas />
            </Box>
          )}
        </ButtonBase>
      );
    })}
  </Box>
  );
};

PemilihBagianDashboard.propTypes = {
  bagianList: PropTypes.arrayOf(
    PropTypes.shape({
      kode: PropTypes.string,
      label: PropTypes.string,
      pendek: PropTypes.string,
      keterangan: PropTypes.string,
      icon: PropTypes.elementType,
    }),
  ).isRequired,
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  penanda: PropTypes.objectOf(PropTypes.number),
};

export default PemilihBagianDashboard;
