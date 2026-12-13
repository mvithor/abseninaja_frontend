import PropTypes from 'prop-types';
import PertanyaanBlok from '../masukan/PertanyaanBlok';
import KolomTeks from '../masukan/KolomTeks';
import PenghitungAngka from '../masukan/PenghitungAngka';

const FormGeografis = ({ nilai, ubah, galat, aksen }) => (
  <>
    <PertanyaanBlok id="f-kecamatan" nomor={1} judul="Di kecamatan mana keluarga tinggal?" galat={galat.kecamatan}>
      <KolomTeks label="Kecamatan" placeholder="Contoh: Natar" aksen={aksen} galat={galat.kecamatan} nilai={nilai.kecamatan} onChange={(v) => ubah((f) => ({ ...f, kecamatan: v }))} />
    </PertanyaanBlok>

    <PertanyaanBlok id="f-desa" nomor={2} judul="Di desa / kelurahan mana?" galat={galat.desa}>
      <KolomTeks label="Desa atau kelurahan" placeholder="Contoh: Sukamaju" aksen={aksen} galat={galat.desa} nilai={nilai.desa} onChange={(v) => ubah((f) => ({ ...f, desa: v }))} />
    </PertanyaanBlok>

    <PertanyaanBlok id="f-jarak_km" nomor={3} judul="Berapa jarak rumah ke sekolah?" bantuan="Perkiraan saja sudah cukup. Geser atau ketuk tombol untuk mengubah." galat={galat.jarak_km}>
      <PenghitungAngka label="jarak ke sekolah" satuan="km" aksen={aksen} min={0.5} max={50} batasBawah={0.1} batasAtas={200} langkah={0.5} nilai={nilai.jarak_km} onChange={(v) => ubah((f) => ({ ...f, jarak_km: v }))} />
    </PertanyaanBlok>

    <PertanyaanBlok id="f-waktu_tempuh_menit" nomor={4} judul="Berapa lama perjalanan dari rumah ke sekolah?" galat={galat.waktu_tempuh_menit}>
      <PenghitungAngka label="lama perjalanan" satuan="menit" aksen={aksen} min={5} max={180} batasBawah={1} batasAtas={300} langkah={5} nilai={nilai.waktu_tempuh_menit} onChange={(v) => ubah((f) => ({ ...f, waktu_tempuh_menit: v }))} />
    </PertanyaanBlok>
  </>
);

FormGeografis.propTypes = { nilai: PropTypes.object.isRequired, ubah: PropTypes.func.isRequired, galat: PropTypes.object.isRequired, aksen: PropTypes.string.isRequired };

export default FormGeografis;
