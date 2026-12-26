// Permintaan yang sudah diputuskan (.bk-rw), keputusan terbaru dulu.
import PropTypes from 'prop-types';
import { tanggalDiSekolah } from '../../../../utils/waktuSekolah.js';
import { tglPendek } from '../../deadline/aturanTenggat.js';
import { AvatarGuru } from '../../tampilan/Alat.jsx';
import { teksDiminta } from './waktuPermintaan.js';
import './bukaKunci.css';

const DaftarKeputusan = ({ daftar, timezone, usang = false }) => (
  <section className="kt bk-rw" aria-busy={usang}>
    <ul>
      {daftar.map((butir) => {
        const k = butir.keputusan ?? {};
        const setuju = k.hasil === 'disetujui';
        const tanggal = tanggalDiSekolah(k.pada, timezone);
        return (
          <li key={butir.id}>
            <div className="bk-or">
              <AvatarGuru nama={butir.guru?.nama} />
              <div>
                <b>{butir.guru?.nama || '-'}</b>
                <span>{[butir.mapel?.nama, butir.kelas?.nama].filter(Boolean).join(' · ')}</span>
              </div>
              <span className={`bk-um ${setuju ? 'ya' : 'tidak'}`}>{setuju ? 'Disetujui' : 'Ditolak'}</span>
            </div>
            <div className="bk-rb">
              <div>
                <span>Jenis perangkat ajar</span>
                <b>{butir.jenis?.label || '-'}</b>
              </div>
              <div>
                <span>{tanggal ? `Diputuskan ${tglPendek(tanggal)}` : 'Diputuskan'}</span>
                <p>{setuju ? `Dibuka sampai ${teksDiminta(k.dibuka_sampai, timezone)}` : k.catatan || 'Tanpa catatan'}</p>
              </div>
              <div>
                <span>Dokumen</span>
                <p>{k.sudah_diunggah_lagi ? 'Sudah diunggah' : 'Belum diunggah'}</p>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  </section>
);

DaftarKeputusan.propTypes = { daftar: PropTypes.array.isRequired, timezone: PropTypes.string, usang: PropTypes.bool };

export default DaftarKeputusan;
