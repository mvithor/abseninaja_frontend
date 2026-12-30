// Mengisi konteks kantin wali dari kueri yang sama dengan menu samping (tanpa permintaan tambahan).
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useNamaAnakBeranda } from 'src/components/wali-mobile/useMobileWali';
import { adaAnakBerkantin } from './aturanKantin';
import { KonteksKantinWali } from './konteksKantinWali';

export default function PenyediaKantinWali({ children }) {
  const terbatasRefund = useSelector((state) => Boolean(state.user?.aksesTerbatasRefund));
  const kantin = adaAnakBerkantin(useNamaAnakBeranda({ enabled: !terbatasRefund }).data);
  return <KonteksKantinWali.Provider value={kantin}>{children}</KonteksKantinWali.Provider>;
}

PenyediaKantinWali.propTypes = { children: PropTypes.node.isRequired };
