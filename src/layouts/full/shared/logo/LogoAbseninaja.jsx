// Logo semua kerangka menurut rancangan: lambang lengkung dan tulisan "abseninaja" (artwork yang sama dengan dark-logo.svg).
// Menu ciut hanya menampilkan lambang. `putih` untuk mode gelap kerangka lama; kerangka itu tanpa `theme.admin`.
import PropTypes from 'prop-types';
import { styled } from '@mui/material';
import logoTerang from 'src/assets/images/logos/dark-logo.svg';
import { MEREK, PERMUKAAN } from '../../../../theme/admin/token.js';
import { CINCIN_KOTAK, CINCIN_LOGO } from './cincinLogo.js';

const Wadah = styled('span', { shouldForwardProp: (p) => p !== 'jarak' })(({ jarak }) => ({
  display: 'inline-flex', alignItems: 'center', gap: jarak, minWidth: 0,
}));
const Cincin = styled('svg', { shouldForwardProp: (p) => p !== 'putih' })(({ theme, putih }) => ({
  flex: '0 0 auto', color: putih ? PERMUKAAN.kertas : theme.admin?.warna.utama ?? MEREK[500],
}));

// Ukuran rancangan (.sb-logo, .tb-logo, dan rail).
const UKURAN_LOGO = Object.freeze({
  samping: { ikon: { width: 24, height: 19.4, marginTop: -2 }, tulisan: 28, jarak: 12 },
  bilah: { ikon: { width: 20, height: 16.2, marginTop: -2 }, tulisan: 22, jarak: 9 },
  ciut: { ikon: { width: 38, height: 30.7 }, tulisan: 0, jarak: 0 },
});

const LogoAbseninaja = ({ ciut = false, diBilah = false, putih = false }) => {
  let bentuk = diBilah ? 'bilah' : 'samping';
  if (ciut) bentuk = 'ciut';
  const { ikon, tulisan, jarak } = UKURAN_LOGO[bentuk];
  return (
    <Wadah jarak={jarak} role="img" aria-label="Abseninaja">
      <Cincin viewBox={CINCIN_KOTAK} style={ikon} putih={putih} aria-hidden="true">
        <path fill="currentColor" fillRule="evenodd" d={CINCIN_LOGO} />
      </Cincin>
      {tulisan > 0 && (
        <img
          src={logoTerang}
          alt=""
          // Di bilah sempit (ponsel 320px dengan lonceng) tulisannya mengecil utuh, tidak menimpa tombol di sebelahnya.
          style={{
            display: 'block', height: tulisan, width: 'auto', minWidth: 0, maxWidth: '100%', objectFit: 'contain', objectPosition: 'left center',
            filter: putih ? 'brightness(0) invert(1)' : undefined,
          }}
        />
      )}
    </Wadah>
  );
};

LogoAbseninaja.propTypes = { ciut: PropTypes.bool, diBilah: PropTypes.bool, putih: PropTypes.bool };

export default LogoAbseninaja;
