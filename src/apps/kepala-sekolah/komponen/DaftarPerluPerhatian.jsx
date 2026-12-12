import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { Box, Button, Typography } from '@mui/material';
import { IconArrowRight } from '@tabler/icons-react';

/** Butir "Perlu perhatian": teks, lalu langkah berikutnya (tautan ke layar yang sesuai atau teks langkah). */
const DaftarPerluPerhatian = ({ butir }) => (
  <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gap: 1.5 }}>
    {butir.map((b) => (
      <Box
        component="li"
        key={b.kunci}
        sx={{
          display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { sm: 'center' }, justifyContent: 'space-between', gap: 1,
        }}
      >
        <Typography variant="body2" sx={{ minWidth: 0 }}>{b.teks}</Typography>
        {b.tautan && (
          <Button
            component={Link}
            to={b.tautan}
            size="small"
            variant="outlined"
            endIcon={<IconArrowRight size={16} aria-hidden="true" />}
            sx={{ alignSelf: { xs: 'flex-start', sm: 'center' }, flexShrink: 0 }}
          >
            {b.labelTautan}
          </Button>
        )}
        {!b.tautan && b.langkah && (
          <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0, maxWidth: { sm: 260 } }}>{b.langkah}</Typography>
        )}
      </Box>
    ))}
  </Box>
);

DaftarPerluPerhatian.propTypes = {
  butir: PropTypes.arrayOf(PropTypes.shape({
    kunci: PropTypes.string.isRequired, teks: PropTypes.string.isRequired, tautan: PropTypes.string, labelTautan: PropTypes.string, langkah: PropTypes.string,
  })).isRequired,
};

export default DaftarPerluPerhatian;
