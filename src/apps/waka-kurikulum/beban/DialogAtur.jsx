// Bagian bersama dialog Atur pengampu dan Atur jadwal: blok yang sedang diatur, kaki, dan kotak galat.
import PropTypes from 'prop-types';
import Ikon from '../tampilan/IkonWaka.jsx';
import { AvatarGuru } from '../tampilan/Alat.jsx';

export const Subjek = ({ mapel, kelas, status, guru, jp }) => (
  <div className="at-sb">
    <div className="at-sa">
      <span className="at-ic" aria-hidden="true"><Ikon nama="buku" s={20} /></span>
      <span>
        <b>{mapel}</b>
        <span>{`Kelas ${kelas}`}</span>
      </span>
      <em>{status}</em>
    </div>
    {guru && (
      <div className="at-sg">
        <AvatarGuru nama={guru} />
        <span>
          <b>{guru}</b>
          <small>{jp === null ? 'Pengampu' : `Pengampu, ${jp} JP per minggu`}</small>
        </span>
      </div>
    )}
  </div>
);
Subjek.propTypes = {
  mapel: PropTypes.string.isRequired, kelas: PropTypes.string.isRequired, status: PropTypes.string.isRequired,
  guru: PropTypes.string, jp: PropTypes.number,
};

export const KakiDialog = ({ keterangan, label, boleh, sibuk, onSimpan, onTutup }) => (
  <>
    {keterangan && <span className="at-n" role="status">{keterangan}</span>}
    <button type="button" className="dabt polos" onClick={onTutup} disabled={sibuk}>Batal</button>
    <button type="button" className="dabt utama" onClick={onSimpan} disabled={!boleh || sibuk}>
      {sibuk ? 'Menyimpan' : label}
    </button>
  </>
);
KakiDialog.propTypes = {
  keterangan: PropTypes.string, label: PropTypes.string.isRequired, boleh: PropTypes.bool.isRequired,
  sibuk: PropTypes.bool.isRequired, onSimpan: PropTypes.func.isRequired, onTutup: PropTypes.func.isRequired,
};

export const Galat = ({ pesan, onUlang }) => (
  <div className="at-gagal" role="alert">
    <span>{pesan}</span>
    {onUlang && <button type="button" className="dabt lunak" onClick={onUlang}>Coba lagi</button>}
  </div>
);
Galat.propTypes = { pesan: PropTypes.string.isRequired, onUlang: PropTypes.func };
