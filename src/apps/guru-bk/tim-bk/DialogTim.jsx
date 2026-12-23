import PropTypes from 'prop-types';
import { Box, Button } from '@mui/material';
import DialogBk from '../tampilan/DialogBk';
import { FONT_ISI, KASAR_BK, PONSEL_BK, useToken } from '../tampilan/tokenBk';

// Ukuran kaki dialog Tim BK (rancangan .tm-dlg): tombol 40px berhuruf 15px, berjarak 12px.
const GAYA_TOMBOL = {
  '&&&.MuiButton-root': { minHeight: 40, padding: '0 20px', fontSize: '15px', [KASAR_BK]: { minHeight: 44 } },
};

/** Dialog Tim BK: `DialogBk` 560px (konfirmasi 480px) dengan jarak isi dan kaki sesuai rancangan. */
const DialogTim = ({ labelUtama, onUtama, onClose, sibuk = false, lebar = 560, children, ...lainnya }) => {
  const t = useToken();
  return (
    <DialogBk
      {...lainnya}
      open
      onClose={onClose}
      sibuk={sibuk}
      lebar={lebar}
      tanpaBatal
      utama={(
        <>
          <Button
            variant="text"
            onClick={onClose}
            disabled={sibuk}
            sx={[GAYA_TOMBOL, { '&&&.MuiButton-root': { border: `1px solid ${t.garis}`, background: t.kertas, '&:hover': { background: t.kabut } } }]}
          >
            Batal
          </Button>
          <Button
            variant="contained"
            onClick={onUtama}
            disabled={sibuk}
            sx={[GAYA_TOMBOL, { ml: '4px', [PONSEL_BK]: { ml: 0, mb: '6px' } }]}
          >
            {labelUtama}
          </Button>
        </>
      )}
    >
      <Box sx={{ pt: '4px', pb: '20px', font: `400 14px/1.6 ${FONT_ISI}`, color: t.t9, [PONSEL_BK]: { pt: '10px', pb: '26px' } }}>
        {children}
      </Box>
    </DialogBk>
  );
};

DialogTim.propTypes = {
  labelUtama: PropTypes.string.isRequired,
  onUtama: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
  sibuk: PropTypes.bool,
  lebar: PropTypes.number,
  children: PropTypes.node,
};

export default DialogTim;
