// Logo portal BK menurut rancangan: ikon cincin dan tulisan "abseninaja" (artwork yang sama dengan dark-logo.svg). Menu ciut
// hanya menampilkan ikon.
import PropTypes from 'prop-types';
import { styled } from '@mui/material';
import logoTerang from 'src/assets/images/logos/dark-logo.svg';
import { CINCIN_KOTAK, CINCIN_LOGO } from './cincinLogo.js';

const Wadah = styled('span', { shouldForwardProp: (p) => p !== 'jarak' })(({ jarak }) => ({
  display: 'inline-flex', alignItems: 'center', gap: jarak, minWidth: 0,
}));
const Cincin = styled('svg')(({ theme }) => ({ flex: '0 0 auto', color: theme.admin.warna.utama }));

// Ukuran rancangan (.sb-logo, .tb-logo, dan rail).
const UKURAN_LOGO = Object.freeze({
  samping: { ikon: { width: 24, height: 19.4, marginTop: -2 }, tulisan: 28, jarak: 12 },
  bilah: { ikon: { width: 20, height: 16.2, marginTop: -2 }, tulisan: 22, jarak: 9 },
  ciut: { ikon: { width: 38, height: 30.7 }, tulisan: 0, jarak: 0 },
});

const LogoBk = ({ ciut = false, diBilah = false }) => {
  let bentuk = diBilah ? 'bilah' : 'samping';
  if (ciut) bentuk = 'ciut';
  const { ikon, tulisan, jarak } = UKURAN_LOGO[bentuk];
  return (
    <Wadah jarak={jarak} role="img" aria-label="Abseninaja">
      <Cincin viewBox={CINCIN_KOTAK} style={ikon} aria-hidden="true">
        <path fill="currentColor" fillRule="evenodd" d={CINCIN_LOGO} />
      </Cincin>
      {tulisan > 0 && <img src={logoTerang} alt="" style={{ display: 'block', height: tulisan, width: 'auto', maxWidth: '100%' }} />}
    </Wadah>
  );
};

LogoBk.propTypes = { ciut: PropTypes.bool, diBilah: PropTypes.bool };

export default LogoBk;
