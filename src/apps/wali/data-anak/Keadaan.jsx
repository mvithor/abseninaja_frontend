// Keadaan memuat dan gagal halaman "Isi Data Anak".
import PropTypes from 'prop-types';
import { IconAlertCircle } from '@tabler/icons-react';

export const Galat = ({ pesan, labelAksi = 'Coba lagi', onAksi }) => (
  <div className="err" role="alert">
    <IconAlertCircle size={24} stroke={1.8} aria-hidden="true" />
    <span className="tx">{pesan}</span>
    <button type="button" className="btn-s" onClick={onAksi}>{labelAksi}</button>
  </div>
);

Galat.propTypes = { pesan: PropTypes.node.isRequired, labelAksi: PropTypes.string, onAksi: PropTypes.func.isRequired };

export const Rangka = ({ tinggi }) => (
  <div role="status" aria-label="Memuat data anak" style={{ display: 'grid', gap: 12 }}>
    {tinggi.map((t, i) => <span key={i} className="sk" style={{ height: t }} aria-hidden="true" />)}
  </div>
);

Rangka.propTypes = { tinggi: PropTypes.arrayOf(PropTypes.number).isRequired };
