// Jawaban satu murid untuk satu tugas, dibuka di bawah namanya: teks, berkas, dan tautan. Berkas diambil dengan token
// sesi web (server memeriksa pengampu), lalu disimpan ke perangkat. Tidak ada isi jawaban yang disimpan di peramban.
import PropTypes from 'prop-types';
import { formatUkuranBerkas, pilihSumberBerkas } from 'src/utils/berkas';
import IkonGuru from '../desain/IkonGuru';
import { tautanAman } from './aturanSesi';
import useUnduhLampiran from './useUnduhLampiran';

const BarisLampiran = ({ lampiran }) => {
  const { sibuk, galat, unduh } = useUnduhLampiran();
  const sumber = pilihSumberBerkas(lampiran.berkas, lampiran.file_url);
  const berkas = sumber?.jenis === 'berkas' ? sumber : null;
  // Lampiran lama belum punya `berkas`: hanya alamat http atau https yang dibuka.
  const warisan = sumber?.jenis === 'warisan' ? sumber.url : null;
  const nama = berkas?.nama ?? lampiran.berkas?.nama ?? lampiran.file_name ?? 'Berkas';
  let keterangan = 'Berkas belum dapat dibuka di web';
  if (berkas) keterangan = sibuk ? 'Mengunduh...' : formatUkuranBerkas(berkas.ukuran);
  else if (warisan) keterangan = 'Berkas lama';

  const isi = (
    <>
      <IkonGuru nama="clip" s={16} />
      <b>{nama}</b>
      <small>{keterangan}</small>
    </>
  );
  let tombol = <span className="pnl-berkas mati">{isi}</span>;
  if (berkas) {
    tombol = <button type="button" className="pnl-berkas" disabled={sibuk} aria-label={`Unduh ${nama}`} onClick={() => unduh(berkas.berkas)}>{isi}</button>;
  } else if (warisan) {
    tombol = <a className="pnl-berkas" href={warisan} target="_blank" rel="noopener noreferrer" aria-label={`Buka ${nama}`}>{isi}</a>;
  }

  return (
    <>
      {tombol}
      {galat && <em className="pnl-galat" role="alert">{galat}</em>}
    </>
  );
};

BarisLampiran.propTypes = {
  lampiran: PropTypes.shape({ berkas: PropTypes.object, file_url: PropTypes.string, file_name: PropTypes.string }).isRequired,
};

const JawabanMurid = ({ murid }) => {
  const tautan = tautanAman(murid.jawaban_link);
  return (
    <div className="pnl-jwb" role="group" aria-label={`Jawaban ${murid.nama}`}>
      {murid.jawaban_text && <p>{murid.jawaban_text}</p>}
      {murid.lampiran.map((l) => <BarisLampiran key={l.id} lampiran={l} />)}
      {tautan && (
        <a className="pnl-berkas" href={tautan} target="_blank" rel="noopener noreferrer">
          <IkonGuru nama="clip" s={16} />
          <b>{tautan}</b>
        </a>
      )}
      {murid.jawaban_link && !tautan && <p>{`Tautan tidak bisa dibuka: ${murid.jawaban_link}`}</p>}
    </div>
  );
};

JawabanMurid.propTypes = {
  murid: PropTypes.shape({
    nama: PropTypes.string, jawaban_text: PropTypes.string, jawaban_link: PropTypes.string, lampiran: PropTypes.array,
  }).isRequired,
};

export default JawabanMurid;
