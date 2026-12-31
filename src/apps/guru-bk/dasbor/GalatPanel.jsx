import PropTypes from 'prop-types';
import { IconAlertTriangle } from '@tabler/icons-react';
import { KeadaanKosongBk } from '../tampilan/potonganBk';

/** Keadaan gagal muat sebuah panel: dibedakan dari keadaan kosong, dengan tombol coba lagi. */
const GalatPanel = ({ judul, pesan, onCobaLagi }) => (
  <KeadaanKosongBk icon={IconAlertTriangle} judul={judul} aksiLabel="Coba lagi" onAksi={onCobaLagi}>
    {pesan}
  </KeadaanKosongBk>
);

GalatPanel.propTypes = {
  judul: PropTypes.string.isRequired,
  pesan: PropTypes.string,
  onCobaLagi: PropTypes.func,
};

export default GalatPanel;
