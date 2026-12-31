import PropTypes from 'prop-types';
import { KeadaanGagal, KeadaanKosong, KeadaanMuat } from '../../../../components/ui/Keadaan.jsx';
import { AksiIkon, IKON_PENSIL } from '../../penyusunan-jadwal/Bagian.jsx';

const GuruMapelTable = ({
  guruMapel = [], mulai = 0, adaData, handleEdit, handleDelete, isLoading, isError, errorMessage, onUlang,
}) => {
  if (isLoading) return <KeadaanMuat teks="Memuat guru mata pelajaran" />;
  if (isError) return <KeadaanGagal judul="Guru mata pelajaran belum dapat dimuat" pesan={errorMessage} onUlang={onUlang} />;
  if (!guruMapel.length) {
    return adaData
      ? <KeadaanKosong ikon="cari" judul="Tidak ada guru yang cocok" teks="Ubah kata pencarian atau pilihan saringannya." />
      : <KeadaanKosong ikon="users" judul="Belum ada guru mata pelajaran" teks="Tentukan siapa mengajar mapel apa di tiap kelas." />;
  }
  return (
    <table className="js-tb lst g">
      <thead>
        <tr>
          <th scope="col">No</th>
          <th scope="col">Nama guru</th>
          <th scope="col">Kode mapel</th>
          <th scope="col">Mata pelajaran</th>
          <th scope="col">Kelas</th>
          <th scope="col" className="ak">Aksi</th>
        </tr>
      </thead>
      <tbody>
        {guruMapel.map((g, i) => {
          const ket = `${g.nama_guru}, ${g.nama_mapel} ${g.nama_kelas}`;
          return (
            <tr key={g.id}>
              <td data-l="No">{mulai + i + 1}</td>
              <td className="kiri nm"><b>{g.nama_guru}</b></td>
              <td data-l="Kode mapel">{g.kode_offering}</td>
              <td data-l="Mata pelajaran">{g.nama_mapel}</td>
              <td data-l="Kelas">{g.nama_kelas}</td>
              <td className="ak">
                <AksiIkon d={IKON_PENSIL} label={`Ubah ${ket}`} onClick={() => handleEdit(g.id)} />
                <AksiIkon ikon="hapus" label={`Hapus ${ket}`} onClick={() => handleDelete(g.id)} />
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
};

GuruMapelTable.propTypes = {
  guruMapel: PropTypes.array,
  mulai: PropTypes.number,
  adaData: PropTypes.bool,
  handleEdit: PropTypes.func.isRequired,
  handleDelete: PropTypes.func.isRequired,
  isLoading: PropTypes.bool,
  isError: PropTypes.bool,
  errorMessage: PropTypes.string,
  onUlang: PropTypes.func,
};

export default GuruMapelTable;
