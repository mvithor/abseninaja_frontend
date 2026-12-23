// Tiga ikon menu rancangan Waka (dasbor-waka-kurikulum.html); goresannya disalin dari rancangan lewat ikon halaman Waka.
import PropTypes from 'prop-types';
import IkonWaka from '../../apps/waka-kurikulum/tampilan/IkonWaka.jsx';

const PROP_IKON = { size: PropTypes.number, stroke: PropTypes.number };

const ikon = (nama) => {
  // Menu samping memberi `size` dan `stroke`, seperti ikon Tabler.
  const Ikon = ({ size = 20, stroke = 1.6, ...lain }) => <IkonWaka {...lain} nama={nama} s={size} w={stroke} />;
  Ikon.propTypes = PROP_IKON;
  Ikon.displayName = `IkonMenuWaka(${nama})`;
  return Ikon;
};

export const IkonDasbor = ikon('home');
export const IkonPerangkatAjar = ikon('buku');
export const IkonLaporanKalender = ikon('lapor');
