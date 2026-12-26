// Satu kelompok dokumen di kolom kanan rincian guru (.wqg): baris untuk dokumen yang punya berkas, kartu kecil untuk yang
// belum diunggah (dengan buka kunci dan kunci kembali).
import PropTypes from 'prop-types';
import IkonWaka from '../../tampilan/IkonWaka.jsx';
import LabelStatus from '../../tampilan/LabelStatus.jsx';
import { formatTanggalWaktu, isKunciDibuka, labelPenugasan, statusUnggah } from '../../../../components/perangkat-ajar/perangkatAjarConfig.js';
import { Segmen } from '../List/SegmenStatus.jsx';

const tenggatTeks = (dok, timezone) => (dok.deadline ? formatTanggalWaktu(dok.deadline, timezone) : 'Belum diatur');
const namaDokumen = (penugasan, dok) => `${dok.jenis?.label || 'Dokumen'} ${labelPenugasan(penugasan)}`;

const Baris = ({ penugasan, dok, denganKelas, bacaSaja, timezone, onPeriksa, onRiwayat }) => {
  const periksa = !bacaSaja && dok.status === 'menunggu_validasi';
  const nama = namaDokumen(penugasan, dok);
  return (
    <li className="wqr">
      <span className="wqn">
        <b>{dok.jenis?.label || '-'}</b>
        <small>
          {denganKelas && `${labelPenugasan(penugasan)} · `}
          {dok.versi_terakhir ? `Versi ${dok.versi_terakhir}` : 'Belum ada versi'}
        </small>
      </span>
      <span className="wqm">
        <span><small>Diunggah</small>{formatTanggalWaktu(dok.diunggah_pada, timezone)}</span>
        <span><small>Tenggat</small>{tenggatTeks(dok, timezone)}</span>
      </span>
      <span className="wqa">
        {dok.terlambat && <LabelStatus nada="l" teks="Terlambat" />}
        <span className="wqa-b">
          <button
            type="button"
            className={`dabt ${periksa ? 'lunak' : 'polos'} tetap`}
            onClick={() => onPeriksa(dok.id)}
            aria-label={`${periksa ? 'Periksa' : 'Lihat'} ${nama}`}
          >
            {periksa ? 'Periksa' : 'Lihat'}
          </button>
          {dok.id && dok.versi_terakhir && (
            <button type="button" className="wib" onClick={() => onRiwayat(penugasan, dok)} aria-label={`Riwayat versi ${nama}`}>
              <IkonWaka nama="riwayat" />
            </button>
          )}
        </span>
      </span>
    </li>
  );
};

const Belum = ({ penugasan, dok, bacaSaja, timezone, onBukaKunci, onKunciKembali }) => {
  const { terkunci } = statusUnggah(dok);
  const dibuka = isKunciDibuka(dok);
  const nama = namaDokumen(penugasan, dok);
  return (
    <li className="wqb">
      <b>{dok.jenis?.label || '-'}</b>
      <span>Tenggat {tenggatTeks(dok, timezone)}</span>
      {dok.terlambat && <LabelStatus status="lewat" />}
      {dibuka && <span>Akses unggah dibuka s.d. {formatTanggalWaktu(dok.kunci_dibuka.sampai, timezone)}</span>}
      {!bacaSaja && terkunci && (
        <button type="button" className="dabt lunak tetap wqb-t" onClick={() => onBukaKunci(penugasan, dok)} aria-label={`Buka kunci ${nama}`}>
          <IkonWaka nama="gembok" s={16} />
          Buka kunci
        </button>
      )}
      {!bacaSaja && !terkunci && dibuka && (
        <button
          type="button"
          className="dabt polos tetap wqb-t"
          onClick={() => onKunciKembali(penugasan, dok)}
          aria-label={`Kunci kembali ${nama}`}
          title={dok.kunci_dibuka?.alasan ? `Alasan dibuka: ${dok.kunci_dibuka.alasan}` : undefined}
        >
          <IkonWaka nama="lock" s={16} />
          Kunci kembali
        </button>
      )}
    </li>
  );
};

const AntreanDokumen = ({
  grup, denganKelas, terbuka, onBuka, bacaSaja, timezone, onPeriksa, onRiwayat, onBukaKunci, onKunciKembali,
}) => {
  const { huruf, judul, ket, butir } = grup;
  const lipat = huruf === 'D';
  const idJudul = `wq-${huruf}`;
  const isiJudul = (
    <>
      <Segmen huruf={[huruf]} />
      <span>{judul}</span>
      <b>{butir.length}</b>
    </>
  );
  const baris = (
    <ul className="wql" id={lipat ? 'wq-Dl' : undefined}>
      {butir.map(({ penugasan, dok }) => (
        <Baris
          key={dok.id || `${penugasan.id}-${dok.jenis?.kode}`}
          penugasan={penugasan}
          dok={dok}
          denganKelas={denganKelas}
          bacaSaja={bacaSaja}
          timezone={timezone}
          onPeriksa={onPeriksa}
          onRiwayat={onRiwayat}
        />
      ))}
    </ul>
  );

  // Belum diunggah dipecah per penugasan bila lebih dari satu kelas yang tampil.
  const perPenugasan = huruf === 'B'
    ? [...butir.reduce((peta, b) => {
      if (!peta.has(b.penugasan.id)) peta.set(b.penugasan.id, { penugasan: b.penugasan, butir: [] });
      peta.get(b.penugasan.id).butir.push(b);
      return peta;
    }, new Map()).values()]
    : [];

  let isi = baris;
  if (huruf === 'B') {
    isi = perPenugasan.map(({ penugasan, butir: milik }) => (
      <div key={penugasan.id}>
        {denganKelas && <h3 className="wqs">{labelPenugasan(penugasan)}</h3>}
        <ul className="wqbl">
          {milik.map((b) => (
            <Belum
              key={b.dok.id || `${penugasan.id}-${b.dok.jenis?.kode}`}
              penugasan={penugasan}
              dok={b.dok}
              bacaSaja={bacaSaja}
              timezone={timezone}
              onBukaKunci={onBukaKunci}
              onKunciKembali={onKunciKembali}
            />
          ))}
        </ul>
      </div>
    ));
  } else if (lipat) {
    isi = terbuka ? baris : <p className="wqp">{ket} Buka untuk melihat daftarnya.</p>;
  }

  return (
    <section className="kt wqg" aria-labelledby={idJudul}>
      {lipat ? (
        <h2 className="wqh wqh-b" id={idJudul}>
          <button type="button" onClick={onBuka} aria-expanded={terbuka} aria-controls={terbuka ? 'wq-Dl' : undefined}>
            {isiJudul}
            <span className="wchv" aria-hidden="true"><IkonWaka nama="chev" /></span>
          </button>
        </h2>
      ) : (
        <div className="wqh">
          <h2 id={idJudul}>{isiJudul}</h2>
          <p>{ket}</p>
        </div>
      )}
      {isi}
    </section>
  );
};

const PROPS_BUTIR = {
  penugasan: PropTypes.object.isRequired,
  dok: PropTypes.object.isRequired,
  bacaSaja: PropTypes.bool.isRequired,
  timezone: PropTypes.string,
};
Baris.propTypes = {
  ...PROPS_BUTIR, denganKelas: PropTypes.bool.isRequired, onPeriksa: PropTypes.func.isRequired, onRiwayat: PropTypes.func.isRequired,
};
Belum.propTypes = { ...PROPS_BUTIR, onBukaKunci: PropTypes.func.isRequired, onKunciKembali: PropTypes.func.isRequired };
AntreanDokumen.propTypes = {
  grup: PropTypes.shape({
    huruf: PropTypes.string.isRequired, judul: PropTypes.string.isRequired, ket: PropTypes.string.isRequired,
    butir: PropTypes.array.isRequired,
  }).isRequired,
  denganKelas: PropTypes.bool.isRequired,
  terbuka: PropTypes.bool.isRequired,
  onBuka: PropTypes.func.isRequired,
  bacaSaja: PropTypes.bool.isRequired,
  timezone: PropTypes.string,
  onPeriksa: PropTypes.func.isRequired,
  onRiwayat: PropTypes.func.isRequired,
  onBukaKunci: PropTypes.func.isRequired,
  onKunciKembali: PropTypes.func.isRequired,
};

export default AntreanDokumen;
