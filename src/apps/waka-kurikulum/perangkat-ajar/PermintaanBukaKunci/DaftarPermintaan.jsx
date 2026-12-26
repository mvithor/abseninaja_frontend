// Kartu antrean permintaan buka kunci, dua kolom. Semester arsip: hanya bisa ditolak.
import PropTypes from 'prop-types';
import { AvatarGuru } from '../../tampilan/Alat.jsx';
import BlokJenis from '../../deadline/BlokJenis.jsx';
import { AlasanGuru } from './IkhtisarPermintaan.jsx';
import { teksDiminta, teksLewat, teksTenggat, umurPermintaan } from './waktuPermintaan.js';
import './bukaKunci.css';

const UmurPermintaan = ({ umur }) => {
  if (!umur) return null;
  return (
    <span className={umur.lama ? 'bk-um lama' : 'bk-um'}>
      <span>
        {umur.hari ? (
          <>
            <span className="bk-um-k">Menunggu </span>
            {`${umur.hari} hari`}
          </>
        ) : 'Hari ini'}
      </span>
    </span>
  );
};
UmurPermintaan.propTypes = { umur: PropTypes.shape({ hari: PropTypes.number, lama: PropTypes.bool }) };

const DaftarPermintaan = ({ daftar, hariIni, timezone, onSetujui, onTolak, bisaSetujui = true, usang = false }) => (
  <ul className="bk-grid">
    {daftar.map((butir) => (
      <li className="kt bk-k" key={butir.id}>
        <div className="bk-or">
          <AvatarGuru nama={butir.guru?.nama} />
          <div>
            <b>{butir.guru?.nama || '-'}</b>
            <span>{[butir.mapel?.nama, butir.kelas?.nama].filter(Boolean).join(' · ')}</span>
          </div>
          <UmurPermintaan umur={umurPermintaan(butir.diminta_pada, hariIni, timezone)} />
        </div>
        <BlokJenis judul={butir.jenis?.label || '-'}>
          <p>
            {[teksTenggat(butir.dokumen?.tenggat, timezone), teksLewat(butir.dokumen?.tenggat, hariIni, timezone)]
              .filter(Boolean).join(' · ')}
          </p>
        </BlokJenis>
        <AlasanGuru alasan={butir.alasan} />
        <div className="bk-f">
          <span>Diminta {teksDiminta(butir.diminta_pada, timezone)}</span>
          <div className="bk-ak">
            <button type="button" className="dabt tg-garis" disabled={usang} onClick={() => onTolak(butir)}>Tolak</button>
            {bisaSetujui && (
              <button type="button" className="dabt utama" disabled={usang} onClick={() => onSetujui(butir)}>Setujui</button>
            )}
          </div>
        </div>
      </li>
    ))}
  </ul>
);

DaftarPermintaan.propTypes = {
  daftar: PropTypes.array.isRequired,
  hariIni: PropTypes.string.isRequired,
  timezone: PropTypes.string,
  onSetujui: PropTypes.func.isRequired,
  onTolak: PropTypes.func.isRequired,
  bisaSetujui: PropTypes.bool,
  usang: PropTypes.bool,
};

export default DaftarPermintaan;
