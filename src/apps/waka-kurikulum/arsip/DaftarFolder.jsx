// Folder arsip (.ar-fg), per jenis atau per guru.
import PropTypes from 'prop-types';
import { inisial } from '../../../layouts/admin-sekolah/gayaBersama.js';
import { STATUS_PERANGKAT } from '../../../components/perangkat-ajar/perangkatAjarConfig.js';
import IkonWaka from '../tampilan/IkonWaka.jsx';
import { hitungan, jumlahWord } from './aturanArsip.js';

/** `denganKemajuan` dimatikan saat daftar disaring menurut status: perbandingannya tidak lagi bermakna. */
const DaftarFolder = ({ folder, denganKemajuan = true, onBuka }) => (
  <ul className="ar-fg">
    {folder.map((f) => {
      const n = f.dokumen.length;
      const setuju = f.dokumen.filter((d) => d.status === STATUS_PERANGKAT.DISETUJUI).length;
      const word = jumlahWord(f.dokumen);
      return (
        <li key={f.kunci}>
          <button type="button" className="ar-fd" data-fokus={f.kunci} onClick={() => onBuka(f.kunci)}>
            <span className="ar-fi" aria-hidden="true">
              {f.guru ? inisial(f.judul) : <IkonWaka nama="folder" s={22} w={1.8} />}
            </span>
            <b>{f.judul}</b>
            <small>{n ? hitungan(f.dokumen) : 'Belum ada berkas'}</small>
            {n > 0 && (
              <span className="ar-jf">
                <span className="ar-cp">{`PDF ${n}`}</span>
                {word > 0 && <span className="ar-cp word">{`Word ${word}`}</span>}
              </span>
            )}
            {denganKemajuan && (
              <span className="ar-pr" aria-hidden="true"><i style={{ width: `${n ? (setuju / n) * 100 : 0}%` }} /></span>
            )}
            {denganKemajuan && n > 0 && <em>{`${setuju} dari ${n} disetujui`}</em>}
          </button>
        </li>
      );
    })}
  </ul>
);

DaftarFolder.propTypes = {
  folder: PropTypes.arrayOf(PropTypes.shape({
    kunci: PropTypes.string.isRequired, judul: PropTypes.string.isRequired, guru: PropTypes.bool,
    dokumen: PropTypes.array.isRequired,
  })).isRequired,
  denganKemajuan: PropTypes.bool,
  onBuka: PropTypes.func.isRequired,
};

export default DaftarFolder;
