// Ikon menu rancangan Waka (dasbor-waka-kurikulum.html); goresannya disalin dari rancangan lewat ikon bersama.
import PropTypes from 'prop-types';
import Ikon from '../../components/ui/Ikon.jsx';

const PROP_IKON = { size: PropTypes.number, stroke: PropTypes.number };

const ikon = (nama) => {
  // Menu samping memberi `size` dan `stroke`, seperti ikon Tabler.
  const IkonMenu = ({ size = 20, stroke = 1.6, ...lain }) => <Ikon {...lain} nama={nama} s={size} w={stroke} />;
  IkonMenu.propTypes = PROP_IKON;
  IkonMenu.displayName = `IkonMenuWaka(${nama})`;
  return IkonMenu;
};

export const IKON_MENU = Object.freeze(Object.fromEntries([
  'home', 'buku', 'beban', 'cakup', 'lapor', 'jsmp', 'jsgm', 'jsjm', 'jsjd', 'jsag', 'ssmon', 'sspk', 'ssgt', 'ssiz', 'klsg', 'klsk',
].map((nama) => [nama, ikon(nama)])));
