import PropTypes from 'prop-types';
import { Box, Typography } from '@mui/material';
import { IconAlertCircle } from '@tabler/icons-react';
import { warnaDesain } from 'src/apps/wali/pantau/warna';

/** Label, kendali, lalu galat atau keterangan. */
const IsianProfil = ({ id, label, galat, keterangan, penuh, children }) => (
  <Box sx={{ minWidth: 0, gridColumn: penuh ? '1 / -1' : 'auto' }}>
    <Typography component="label" htmlFor={id} sx={{ display: 'block', mb: '8px', fontWeight: 600, fontSize: 13 }}>{label}</Typography>
    {children}
    {galat ? (
      <Typography id={`${id}-galat`} role="alert" sx={(theme) => ({ display: 'flex', alignItems: 'center', gap: '6px', mt: '6px', fontSize: 12, color: warnaDesain(theme).galatTeks })}>
        <IconAlertCircle size={15} aria-hidden />
        {galat}
      </Typography>
    ) : keterangan ? (
      <Typography id={`${id}-ket`} sx={(theme) => ({ mt: '6px', fontSize: 12, color: warnaDesain(theme).redup })}>{keterangan}</Typography>
    ) : null}
  </Box>
);

IsianProfil.propTypes = { id: PropTypes.string.isRequired, label: PropTypes.string.isRequired, galat: PropTypes.string, keterangan: PropTypes.string, penuh: PropTypes.bool, children: PropTypes.node };

export default IsianProfil;
