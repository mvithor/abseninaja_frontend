import PropTypes from 'prop-types';
import { IconPaperclip, IconStar, IconTrophy } from '@tabler/icons-react';
import { ada, formatTanggal } from 'src/components/wali-mobile/mobileConfig';
import { isJuara, label, tautanAman } from './dataPrestasi';

/** Satu kartu galeri. Foto kegiatan bila ada, selain itu piala (juara) atau bintang. */
const KartuPrestasi = ({ p, anak = [], onRincian, onSertifikat }) => {
  const foto = tautanAman(p.foto_kegiatan_url);
  const juara = isJuara(p.peringkat);
  const Piala = juara ? IconTrophy : IconStar;
  const capaian = [label(p.peringkat), label(p.tingkat)].filter(ada).join(' · ');
  return (
    <li className="kt prk">
      <div className="prcov">
        {foto ? (
          <img className="prfoto" src={foto} alt={`Foto kegiatan ${p.nama_prestasi}`} loading="lazy" />
        ) : (
          <span className={`prpiala${juara ? ' juara' : ''}`} aria-hidden="true">
            <Piala size={56} stroke={1.4} />
          </span>
        )}
      </div>
      <div className="prkb">
        {capaian && <b className="prper">{capaian}</b>}
        <h3>{p.nama_prestasi}</h3>
        <small>
          {ada(p.penyelenggara) && <span>{p.penyelenggara}</span>}
          {ada(p.tanggal_pencapaian) && <span>{formatTanggal(p.tanggal_pencapaian)}</span>}
        </small>
        <span className="prtags">
          {ada(p.kategori_sifat) && <span className="tg">{label(p.kategori_sifat)}</span>}
          {p.ekskul?.nama_ekskul && <span className="tg izin">{p.ekskul.nama_ekskul}</span>}
          {anak.map((nama) => (
            <span key={nama} className="tg jalan">{nama}</span>
          ))}
        </span>
        <div className="praks">
          <button type="button" className="btn" onClick={() => onRincian(p)}>Rincian</button>
          {tautanAman(p.bukti_sertifikat_url) && (
            <button type="button" className="btn" onClick={() => onSertifikat(p)}>
              <IconPaperclip size={16} aria-hidden="true" />
              Sertifikat
            </button>
          )}
        </div>
      </div>
    </li>
  );
};

KartuPrestasi.propTypes = { p: PropTypes.object.isRequired, anak: PropTypes.array, onRincian: PropTypes.func.isRequired, onSertifikat: PropTypes.func.isRequired };

export default KartuPrestasi;
