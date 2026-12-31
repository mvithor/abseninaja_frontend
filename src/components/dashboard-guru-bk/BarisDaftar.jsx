import PropTypes from 'prop-types';
import { Box, ButtonBase, Typography } from '@mui/material';
import { IconChevronRight } from '@tabler/icons-react';
import { sorotKaca } from 'src/components/glass/glassGaya';
import { useGlass } from 'src/components/glass/glassContext';

// Baris daftar yang bisa diklik (ListRow): leading, teks utama & sekunder, isi tambahan, trailing, chevron.
// Tinggi minimal 56px; pemisah antarbaris hilang saat hover. Dasar baris prioritas, jadwal, pengaduan,
// dan tindak lanjut.
const BarisDaftar = ({ leading, primary, secondary, extra, trailing, chevron = true, onClick, redup = false, dimmed = false, ariaLabel }) => {
  const glass = useGlass();
  return (
  <ButtonBase
    onClick={onClick}
    aria-label={ariaLabel}
    sx={(theme) => ({
      display: 'flex',
      alignItems: 'flex-start',
      gap: 1.5,
      width: '100%',
      minHeight: 56,
      py: 1.5,
      px: 1,
      textAlign: 'left',
      borderRadius: `${theme.shape.borderRadius}px`,
      '& + &': { boxShadow: `0 -1px 0 ${theme.palette.divider}` },
      opacity: dimmed ? 0.38 : 1,
      transition: 'background-color .2s, opacity .25s',
      '&:hover, &.Mui-focusVisible': { bgcolor: glass ? sorotKaca(theme) : 'action.hover', boxShadow: 'none' },
      '&:hover + &': { boxShadow: 'none' },
      '&.Mui-focusVisible': { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
      // Gaya referensi: baris lepas tanpa garis pemisah, sudut 16px.
      ...(glass && { borderRadius: '16px', '& + &': { boxShadow: 'none' }, px: 1.5 }),
    })}
  >
    {leading}
    <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0.25 }}>
      <Typography
        variant="body1"
        component="div"
        sx={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', color: redup ? 'text.secondary' : 'text.primary' }}
      >
        {primary}
      </Typography>
      {secondary && (
        <Typography variant="body2" color="text.secondary" component="div" sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {secondary}
        </Typography>
      )}
      {extra && <Box sx={{ mt: 0.75 }}>{extra}</Box>}
    </Box>
    {(trailing || chevron) && (
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0, alignSelf: { xs: 'flex-start', sm: 'center' } }}>
        {trailing}
        {chevron && (
          <Box component="span" aria-hidden sx={(theme) => ({ display: 'inline-flex', color: theme.custom.inkMuted })}>
            <IconChevronRight size={16} />
          </Box>
        )}
      </Box>
    )}
  </ButtonBase>
  );
};

BarisDaftar.propTypes = {
  leading: PropTypes.node,
  primary: PropTypes.node.isRequired,
  secondary: PropTypes.node,
  extra: PropTypes.node,
  trailing: PropTypes.node,
  chevron: PropTypes.bool,
  onClick: PropTypes.func,
  redup: PropTypes.bool,
  dimmed: PropTypes.bool,
  ariaLabel: PropTypes.string,
};

export default BarisDaftar;
