// Pilihan kelas pada satu tugas yang dikirim ke beberapa kelas, dengan sisa pekerjaan tiap kelas (rancangan .tg-kls).
import PropTypes from 'prop-types';
import Dropdown from 'src/apps/admin-sekolah/dasbor/umum/Dropdown';
import { perluBaris } from './kelompokTugas.js';

const keteranganKelas = (t) => {
  const perlu = perluBaris(t);
  if (perlu > 0) return `${perlu} perlu dinilai`;
  return (t.metrics?.submissions_graded ?? 0) > 0 ? 'selesai dinilai' : 'belum ada';
};

const PilihKelasTugas = ({ baris, id, onPilih }) => (
  <div className="tg-kls">
    <Dropdown
      id="tg-kelas-rinci" label="Kelas" teks={baris.find((t) => t.id === id)?.jadwal?.kelas ?? ''} abaikanPilihUlang
      opsi={baris.map((t) => ({ nilai: t.id, teks: t.jadwal?.kelas ?? '', kecil: t.status === 'PUBLISHED' ? keteranganKelas(t) : '', dipilih: t.id === id }))}
      onPilih={onPilih}
    />
  </div>
);

PilihKelasTugas.propTypes = { baris: PropTypes.array.isRequired, id: PropTypes.string.isRequired, onPilih: PropTypes.func.isRequired };

export default PilihKelasTugas;
