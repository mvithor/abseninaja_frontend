import PropTypes from 'prop-types';
import { KeadaanGagal, KeadaanKosong, KeadaanMuat } from '../../../../components/ui/Keadaan.jsx';
import { AksiIkon, IKON_MATA, IKON_PENSIL } from '../../penyusunan-jadwal/Bagian.jsx';

/** "Guru terisi": `isi` = `{ kelas, terisi }`; null = belum diketahui. */
const GuruTerisi = ({ isi }) => {
  if (!isi) return <span className="js-st">-</span>;
  if (!isi.kelas) return <span className="js-st">Belum dipakai</span>;
  const kurang = isi.kelas - isi.terisi;
  return kurang > 0
    ? <span className="js-st kurang">{`${kurang} kelas belum`}</span>
    : <span className="js-st">Semua kelas</span>;
};
GuruTerisi.propTypes = { isi: PropTypes.shape({ kelas: PropTypes.number, terisi: PropTypes.number }) };

const MataPelajaranTable = ({
  mapel, guruTerisi, adaData, onRinci, onUbah, onHapus, isLoading, isError, errorMessage, onUlang,
}) => {
  if (isLoading) return <KeadaanMuat teks="Memuat mata pelajaran" />;
  if (isError) return <KeadaanGagal judul="Mata pelajaran belum dapat dimuat" pesan={errorMessage} onUlang={onUlang} />;
  if (!mapel.length) {
    return adaData
      ? <KeadaanKosong ikon="cari" judul="Tidak ada mata pelajaran yang cocok" teks="Ubah kata pencarian atau pilihan kelasnya." />
      : <KeadaanKosong ikon="buku" judul="Belum ada mata pelajaran" teks="Tambahkan mata pelajaran yang diajarkan di sekolah." />;
  }
  return (
    <table className="js-tb lst m">
      <thead>
        <tr>
          <th scope="col">Kode</th>
          <th scope="col">Mata pelajaran</th>
          <th scope="col">Kelas</th>
          <th scope="col">Guru terisi</th>
          <th scope="col" className="ak">Aksi</th>
        </tr>
      </thead>
      <tbody>
        {mapel.map((m) => {
          const n = Number(m.jumlah_kelas) || 0;
          return (
            <tr key={m.id}>
              <td data-l="Kode">{m.kode_mapel}</td>
              <td className="kiri nm"><b>{m.nama_mapel}</b></td>
              <td data-l="Kelas">{n ? `${n} kelas` : 'Belum ada'}</td>
              <td data-l="Guru terisi"><GuruTerisi isi={guruTerisi(m)} /></td>
              <td className="ak">
                <AksiIkon d={IKON_MATA} label={`Rincian ${m.nama_mapel}`} onClick={() => onRinci(m)} />
                <AksiIkon d={IKON_PENSIL} label={`Ubah ${m.nama_mapel}`} onClick={() => onUbah(m)} />
                <AksiIkon ikon="hapus" label={`Hapus ${m.nama_mapel}`} onClick={() => onHapus(m)} />
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
};

MataPelajaranTable.propTypes = {
  mapel: PropTypes.array.isRequired,
  guruTerisi: PropTypes.func.isRequired,
  adaData: PropTypes.bool,
  onRinci: PropTypes.func.isRequired,
  onUbah: PropTypes.func.isRequired,
  onHapus: PropTypes.func.isRequired,
  isLoading: PropTypes.bool,
  isError: PropTypes.bool,
  errorMessage: PropTypes.string,
  onUlang: PropTypes.func,
};

export default MataPelajaranTable;
