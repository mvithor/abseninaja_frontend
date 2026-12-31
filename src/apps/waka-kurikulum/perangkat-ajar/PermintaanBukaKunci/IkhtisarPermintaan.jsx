// Bagian yang sama di dialog setujui dan tolak: jenis, guru, tenggat, dan alasan guru.
import PropTypes from 'prop-types';
import BlokJenis from '../../deadline/BlokJenis.jsx';
import { teksTenggat } from './waktuPermintaan.js';

export const AlasanGuru = ({ alasan }) => (
  <div className="bk-al">
    <span>Alasan guru</span>
    <p>{alasan || '-'}</p>
  </div>
);
AlasanGuru.propTypes = { alasan: PropTypes.string };

const mapelKelas = ({ mapel, kelas }) => [mapel?.nama, kelas?.nama].filter(Boolean).join(' ');

const IkhtisarPermintaan = ({ butir, timezone }) => (
  <>
    <BlokJenis judul={butir.jenis?.label || '-'}>
      <p>{[butir.guru?.nama, mapelKelas(butir)].filter(Boolean).join(' · ')}</p>
      <p>{teksTenggat(butir.dokumen?.tenggat, timezone)}</p>
    </BlokJenis>
    <AlasanGuru alasan={butir.alasan} />
  </>
);
IkhtisarPermintaan.propTypes = { butir: PropTypes.object.isRequired, timezone: PropTypes.string };

export default IkhtisarPermintaan;
