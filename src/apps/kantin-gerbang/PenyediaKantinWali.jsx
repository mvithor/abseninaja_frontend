// Mengisi konteks kantin wali dari kueri yang sama dengan menu samping (tanpa permintaan tambahan).
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useNamaAnakBeranda } from 'src/components/wali-mobile/useMobileWali';
import { KonteksKantinWali } from './konteksKantinWali';
import useKantinWaliTampil from './useKantinWaliTampil';

export default function PenyediaKantinWali({ children }) {
  const terbatasRefund = useSelector((state) => Boolean(state.user?.aksesTerbatasRefund));
  const kantin = useKantinWaliTampil(useNamaAnakBeranda({ enabled: !terbatasRefund }).data);
  return <KonteksKantinWali.Provider value={kantin}>{children}</KonteksKantinWali.Provider>;
}

PenyediaKantinWali.propTypes = { children: PropTypes.node.isRequired };
