import PropTypes from 'prop-types';
import { IconBike, IconBus, IconCar, IconHelmet, IconMotorbike, IconWalk } from '@tabler/icons-react';
import PertanyaanBlok from '../masukan/PertanyaanBlok';
import PilihanKartu from '../masukan/PilihanKartu';
import { MODA } from 'src/components/wali-data/waliConfig';

const IKON_MODA = { jalan_kaki: IconWalk, sepeda: IconBike, motor: IconMotorbike, diantar: IconCar, angkutan_umum: IconBus, ojek: IconHelmet };
const OPSI_MODA = MODA.map((m) => ({ ...m, ikon: IKON_MODA[m.kode] }));
const OPSI_SIM = [
  { kode: 'ya', label: 'Sudah punya SIM' },
  { kode: 'tidak', label: 'Belum punya SIM' },
];

const FormKendaraan = ({ nilai, ubah, galat, aksen }) => (
  <>
    <PertanyaanBlok id="f-moda" nomor={1} judul="Bagaimana anak berangkat ke sekolah?" bantuan="Pilih cara yang paling sering dipakai." galat={galat.moda}>
      <PilihanKartu ariaLabel="Cara berangkat ke sekolah" aksen={aksen} kolom={2} opsi={OPSI_MODA} nilai={nilai.moda} onChange={(v) => ubah((f) => ({ ...f, moda: v, punya_sim: v === 'motor' ? f.punya_sim : null }))} />
    </PertanyaanBlok>

    {nilai.moda === 'motor' && (
      <PertanyaanBlok id="f-punya_sim" nomor={2} judul="Apakah anak sudah punya SIM?" bantuan="Untuk keselamatan anak di perjalanan." galat={galat.punya_sim}>
        <PilihanKartu ariaLabel="Kepemilikan SIM" aksen={aksen} opsi={OPSI_SIM} nilai={nilai.punya_sim === true ? 'ya' : nilai.punya_sim === false ? 'tidak' : ''} onChange={(v) => ubah((f) => ({ ...f, punya_sim: v === 'ya' }))} />
      </PertanyaanBlok>
    )}
  </>
);

FormKendaraan.propTypes = { nilai: PropTypes.object.isRequired, ubah: PropTypes.func.isRequired, galat: PropTypes.object.isRequired, aksen: PropTypes.string.isRequired };

export default FormKendaraan;
