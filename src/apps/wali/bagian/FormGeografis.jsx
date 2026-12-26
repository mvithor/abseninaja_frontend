import PropTypes from 'prop-types';
import PertanyaanBlok from '../masukan/PertanyaanBlok';
import KolomTeks from '../masukan/KolomTeks';
import PenghitungAngka from '../masukan/PenghitungAngka';

const FormGeografis = ({ nilai, ubah, galat }) => (
  <>
    <section className="dakl">
      <h2>Tempat tinggal</h2>
      <div className="dafg">
        <PertanyaanBlok id="f-kecamatan" htmlFor="i-kecamatan" judul="Kecamatan" galat={galat.kecamatan}>
          <KolomTeks id="i-kecamatan" label="Kecamatan" placeholder="Contoh: Natar" galat={galat.kecamatan} nilai={nilai.kecamatan} onChange={(v) => ubah((f) => ({ ...f, kecamatan: v }))} />
        </PertanyaanBlok>

        <PertanyaanBlok id="f-desa" htmlFor="i-desa" judul="Desa atau Kelurahan" galat={galat.desa}>
          <KolomTeks id="i-desa" label="Desa atau kelurahan" placeholder="Contoh: Sukamaju" galat={galat.desa} nilai={nilai.desa} onChange={(v) => ubah((f) => ({ ...f, desa: v }))} />
        </PertanyaanBlok>
      </div>
    </section>

    <section className="dakl">
      <h2>Perjalanan ke sekolah</h2>
      <div className="dafg">
        <PertanyaanBlok id="f-jarak_km" htmlFor="i-jarak_km" judul="Jarak rumah ke sekolah" bantuan="Perkiraan saja" galat={galat.jarak_km}>
          <PenghitungAngka id="i-jarak_km" label="jarak ke sekolah" satuan="km" min={0.5} max={50} batasBawah={0.1} batasAtas={200} langkah={0.5} nilai={nilai.jarak_km} galat={galat.jarak_km} onChange={(v) => ubah((f) => ({ ...f, jarak_km: v }))} />
        </PertanyaanBlok>

        <PertanyaanBlok id="f-waktu_tempuh_menit" htmlFor="i-waktu_tempuh_menit" judul="Lama perjalanan" bantuan="Sekali jalan" galat={galat.waktu_tempuh_menit}>
          <PenghitungAngka id="i-waktu_tempuh_menit" label="lama perjalanan" satuan="menit" min={5} max={180} batasBawah={1} batasAtas={300} langkah={5} nilai={nilai.waktu_tempuh_menit} galat={galat.waktu_tempuh_menit} onChange={(v) => ubah((f) => ({ ...f, waktu_tempuh_menit: v }))} />
        </PertanyaanBlok>
      </div>
    </section>
  </>
);

FormGeografis.propTypes = { nilai: PropTypes.object.isRequired, ubah: PropTypes.func.isRequired, galat: PropTypes.object.isRequired };

export default FormGeografis;
