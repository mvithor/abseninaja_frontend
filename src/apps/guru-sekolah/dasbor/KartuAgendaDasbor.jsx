// Kartu "Agenda terdekat" (gr-ag): agenda kalender sekolah untuk guru, lima terdekat dalam 90 hari.
import PropTypes from 'prop-types';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import KartuGuru from '../desain/KartuGuru';
import TagGuru from '../desain/TagGuru';
import { susunAgendaDasbor } from './agendaDasbor';

export const HARI_KE_DEPAN_AGENDA = 90;

const KartuAgendaDasbor = ({ agenda, daftar, hariIni }) => {
  const baris = susunAgendaDasbor(daftar, hariIni);
  return (
    <KartuGuru id="gr-ag" ikon="cal" judul="Agenda terdekat" sub="Dari kalender sekolah.">
      {agenda.isPending ? (
        <span className="sk" style={{ height: 220, borderRadius: 12 }} aria-busy="true" />
      ) : agenda.isError && !agenda.data ? (
        <GalatKp judul="Agenda belum bisa dimuat" pesan={agenda.error?.message} onUlang={() => agenda.refetch()} />
      ) : baris.length === 0 ? (
        <div className="kx-ok"><b>Tidak ada agenda</b><span>{`Tidak ada agenda dalam ${HARI_KE_DEPAN_AGENDA} hari ke depan.`}</span></div>
      ) : (
        <ul className="gr-ag">
          {baris.map((a) => (
            <li key={a.id}>
              <span className="nm"><b>{a.judul}</b><small>{a.sub}</small></span>
              {a.cakupan ? (
                <span className="tgs"><TagGuru {...a.tag} /><TagGuru teks={a.cakupan} /></span>
              ) : <TagGuru {...a.tag} />}
            </li>
          ))}
        </ul>
      )}
    </KartuGuru>
  );
};

KartuAgendaDasbor.propTypes = { agenda: PropTypes.object.isRequired, daftar: PropTypes.array.isRequired, hariIni: PropTypes.string.isRequired };

export default KartuAgendaDasbor;
