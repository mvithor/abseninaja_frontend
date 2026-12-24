// Jawaban satu murid untuk satu tugas: teks, tautan, dan berkas. Berkas diambil dengan token sesi web (server memeriksa
// pengampu), lalu disimpan ke perangkat. Tidak ada isi jawaban yang disimpan di peramban.
import PropTypes from 'prop-types';
import DialogLaporan from 'src/apps/kepala-sekolah/laporan/DialogLaporan';
import { formatUkuranBerkas, pilihSumberBerkas } from 'src/utils/berkas';
import { statusKumpul, tautanAman } from './aturanSesi';
import useUnduhLampiran from './useUnduhLampiran';

const BarisLampiran = ({ lampiran }) => {
  const { sibuk, galat, unduh } = useUnduhLampiran();
  const sumber = pilihSumberBerkas(lampiran.berkas, lampiran.file_url);
  const berkas = sumber?.jenis === 'berkas' ? sumber : null;
  // Lampiran lama belum punya `berkas`: hanya alamat http atau https yang dibuka.
  const warisan = sumber?.jenis === 'warisan' ? sumber.url : null;
  const nama = berkas?.nama ?? lampiran.berkas?.nama ?? lampiran.file_name ?? 'Berkas';
  let keterangan = 'Berkas belum dapat dibuka di web';
  if (berkas) keterangan = formatUkuranBerkas(berkas.ukuran);
  else if (warisan) keterangan = 'Berkas lama';

  return (
    <li>
      <div className="pn-info">
        <b>{nama}</b>
        <small>{keterangan}</small>
        {galat && <small className="pn-salah" role="alert">{galat}</small>}
      </div>
      {berkas && (
        <button type="button" className="bt" disabled={sibuk} aria-label={`Unduh ${nama}`} onClick={() => unduh(berkas.berkas)}>
          {sibuk ? 'Mengunduh...' : 'Unduh'}
        </button>
      )}
      {warisan && <a className="bt pn-taut-berkas" href={warisan} target="_blank" rel="noopener noreferrer" aria-label={`Buka ${nama}`}>Buka</a>}
    </li>
  );
};

BarisLampiran.propTypes = {
  lampiran: PropTypes.shape({ berkas: PropTypes.object, file_url: PropTypes.string, file_name: PropTypes.string }).isRequired,
};

const JawabanMurid = ({ murid, zona, onTutup }) => {
  const tautan = tautanAman(murid.jawaban_link);
  return (
    <DialogLaporan
      buka onTutup={onTutup} judul={`Jawaban ${murid.nama}`} keterangan={statusKumpul(murid, zona)}
      kaki={<button type="button" className="btn-s" onClick={onTutup}>Tutup</button>}
    >
      <div className="pn-form">
        {murid.jawaban_text && <p className="pn-jawab">{murid.jawaban_text}</p>}
        {murid.jawaban_link && (
          tautan
            ? <a className="pn-tautan" href={tautan} target="_blank" rel="noopener noreferrer">{tautan}</a>
            : <p className="pn-jawab">{`Tautan tidak bisa dibuka: ${murid.jawaban_link}`}</p>
        )}
        {murid.lampiran.length > 0 && (
          <ul className="pn-baris">{murid.lampiran.map((l) => <BarisLampiran key={l.id} lampiran={l} />)}</ul>
        )}
      </div>
    </DialogLaporan>
  );
};

JawabanMurid.propTypes = {
  murid: PropTypes.shape({
    nama: PropTypes.string, jawaban_text: PropTypes.string, jawaban_link: PropTypes.string, lampiran: PropTypes.array,
    submitted_at: PropTypes.string, is_late: PropTypes.bool,
  }).isRequired,
  zona: PropTypes.string,
  onTutup: PropTypes.func.isRequired,
};

export default JawabanMurid;
