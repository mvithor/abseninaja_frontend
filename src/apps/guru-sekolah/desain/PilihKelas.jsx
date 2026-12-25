// Menu kelas berpencarian di atas `Dropdown`: jumlah murid di kanan; pilihan ganda punya "Pilih semua" dan "Selesai".
import PropTypes from 'prop-types';
import Dropdown from 'src/apps/admin-sekolah/dasbor/umum/Dropdown';
import { opsiKelas, pilihKelas, SELESAI, teksKelas } from './aturanPilih.js';
import './PilihKelas.css';

const PilihKelas = ({
  id, kelas, nilai, onUbah, ganda = false, label = 'Kelas', kosong = 'Pilih kelas', galat = false, keteranganId, nonaktif = false,
}) => (
  <Dropdown
    id={id} label={label} teks={teksKelas(kelas, nilai, kosong)} opsi={opsiKelas(kelas, nilai, ganda)}
    onPilih={(butir) => {
      const baru = pilihKelas(kelas, nilai, butir, ganda);
      if (baru !== null) onUbah(baru);
    }}
    tetapTerbuka={ganda ? (butir) => butir !== SELESAI : undefined}
    ganda={ganda} cari teksCari="Cari kelas" galat={galat} keteranganId={keteranganId} nonaktif={nonaktif}
    abaikanPilihUlang={!ganda} tinggiOpsi={44}
  />
);

const idKelas = PropTypes.oneOfType([PropTypes.string, PropTypes.number]);

PilihKelas.propTypes = {
  id: PropTypes.string.isRequired,
  kelas: PropTypes.arrayOf(PropTypes.shape({ id: idKelas.isRequired, teks: PropTypes.string.isRequired, jumlah: PropTypes.number })).isRequired,
  nilai: PropTypes.oneOfType([idKelas, PropTypes.arrayOf(idKelas)]),
  onUbah: PropTypes.func.isRequired,
  ganda: PropTypes.bool,
  label: PropTypes.string,
  kosong: PropTypes.string,
  galat: PropTypes.bool,
  keteranganId: PropTypes.string,
  nonaktif: PropTypes.bool,
};

export default PilihKelas;
