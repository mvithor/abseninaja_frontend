// Tab "Mid dan Ujian Semester": satu kartu per kelas dan mata pelajaran, dua baris (PTS dan PAS), termasuk yang belum
// punya sesi.
import PropTypes from 'prop-types';
import Dropdown from 'src/apps/admin-sekolah/dasbor/umum/Dropdown';
import { kartuSesi, opsiSaringKelas } from './aturanDaftar';
import { LABEL_JENIS } from './aturanSesi';
import { Kosongan } from './Bagian';

const Baris = ({ jenis, sesi, kartu, terkunci, onBuka, onBuat }) => {
  const nama = `${LABEL_JENIS[jenis]} ${kartu.kelas}`;
  let ket = 'Belum dibuat';
  let tombol = null;
  if (sesi?.penilaian_id) {
    const { dinilai, total, perlu } = kartuSesi(sesi);
    ket = perlu > 0 ? `${dinilai} dari ${total} murid dinilai` : 'Selesai';
    const aksi = terkunci || perlu === 0 ? 'Lihat nilai' : 'Isi nilai';
    tombol = <button type="button" className="bt" aria-label={`${aksi} ${nama}`} onClick={() => onBuka(sesi.penilaian_id)}>{aksi}</button>;
  } else if (!terkunci) {
    tombol = <button type="button" className="bt" aria-label={`Buat ${nama}`} onClick={() => onBuat({ jenis, offeringId: kartu.offering_id })}>Buat</button>;
  }
  return <li><span><b>{LABEL_JENIS[jenis]}</b><small>{ket}</small></span>{tombol}</li>;
};
Baris.propTypes = {
  jenis: PropTypes.oneOf(['PTS', 'PAS']).isRequired, sesi: PropTypes.object, kartu: PropTypes.object.isRequired,
  terkunci: PropTypes.bool, onBuka: PropTypes.func.isRequired, onBuat: PropTypes.func.isRequired,
};

const DaftarMid = ({ kelas, offeringId, onKelas, terkunci = false, onBuka, onBuat }) => {
  if (kelas.length === 0) return <Kosongan judul="Belum ada penilaian" teks="Belum ada kelas yang diampu pada semester berjalan." />;
  const tampil = offeringId ? kelas.filter((k) => k.offering_id === offeringId) : kelas;
  const opsi = opsiSaringKelas(kelas, offeringId);
  return (
    <>
      <div className="pn-saring">
        <div className="pn-dd">
          <Dropdown
            abaikanPilihUlang
            id="pn-m-kelas" label="Kelas" teks={(opsi.find((o) => o.dipilih) ?? opsi[0]).teks} opsi={opsi}
            onPilih={onKelas} cari teksCari="Cari kelas"
          />
        </div>
      </div>
      <div className="pn-kg">
        {tampil.map((k) => (
          <article key={k.offering_id} className="kt pn-c pn-mid">
            <div>
              <h3>{k.kelas}</h3>
              <p className="pn-c-b">{`${k.mapel} · ${k.total} murid`}</p>
            </div>
            <ul>
              {['PTS', 'PAS'].map((j) => <Baris key={j} jenis={j} sesi={k[j]} kartu={k} terkunci={terkunci} onBuka={onBuka} onBuat={onBuat} />)}
            </ul>
          </article>
        ))}
      </div>
    </>
  );
};

DaftarMid.propTypes = {
  kelas: PropTypes.array.isRequired,
  offeringId: PropTypes.string.isRequired,
  onKelas: PropTypes.func.isRequired,
  terkunci: PropTypes.bool,
  onBuka: PropTypes.func.isRequired,
  onBuat: PropTypes.func.isRequired,
};

export default DaftarMid;
