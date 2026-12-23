import PropTypes from 'prop-types';
import PertanyaanBlok from '../masukan/PertanyaanBlok';
import PilihanKartu from '../masukan/PilihanKartu';
import PilihanSegmen from '../masukan/PilihanSegmen';
import { MODA } from 'src/components/wali-data/waliConfig';

const OPSI_SIM = [
  { kode: 'ya', label: 'Sudah' },
  { kode: 'tidak', label: 'Belum' },
];

const FormKendaraan = ({ nilai, ubah, galat }) => (
  <section className="dakl">
    <div className="dafg">
      <PertanyaanBlok id="f-moda" grup penuh judul="Cara anak berangkat" bantuan="Yang paling sering dipakai" galat={galat.moda}>
        <PilihanKartu ariaLabel="Cara berangkat ke sekolah" opsi={MODA} nilai={nilai.moda} onChange={(v) => ubah((f) => ({ ...f, moda: v, punya_sim: v === 'motor' ? f.punya_sim : null }))} />
      </PertanyaanBlok>

      {nilai.moda === 'motor' && (
        <PertanyaanBlok id="f-punya_sim" grup penuh judul="Apakah anak sudah punya SIM?" galat={galat.punya_sim}>
          <PilihanSegmen ariaLabel="Kepemilikan SIM" opsi={OPSI_SIM} nilai={nilai.punya_sim === true ? 'ya' : nilai.punya_sim === false ? 'tidak' : ''} onChange={(v) => ubah((f) => ({ ...f, punya_sim: v === 'ya' }))} />
        </PertanyaanBlok>
      )}
    </div>
  </section>
);

FormKendaraan.propTypes = { nilai: PropTypes.object.isRequired, ubah: PropTypes.func.isRequired, galat: PropTypes.object.isRequired };

export default FormKendaraan;
