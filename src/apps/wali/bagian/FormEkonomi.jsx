import PropTypes from 'prop-types';
import PertanyaanBlok from '../masukan/PertanyaanBlok';
import PilihanKartu from '../masukan/PilihanKartu';
import PilihanChip from '../masukan/PilihanChip';
import PenghitungAngka from '../masukan/PenghitungAngka';
import PilihPekerjaan from '../masukan/PilihPekerjaan';
import { BANTUAN, PEKERJAAN_AYAH, PEKERJAAN_IBU, PENGHASILAN } from 'src/components/wali-data/waliConfig';

const FormEkonomi = ({ nilai, ubah, galat, aksen }) => (
  <>
    <PertanyaanBlok id="f-penghasilan_rentang" nomor={1} judul="Berapa penghasilan keluarga setiap bulan?" bantuan="Jumlah penghasilan ayah dan ibu. Pilih rentang yang paling mendekati." galat={galat.penghasilan_rentang}>
      <PilihanKartu ariaLabel="Penghasilan keluarga per bulan" aksen={aksen} opsi={PENGHASILAN} nilai={nilai.penghasilan_rentang} onChange={(v) => ubah((f) => ({ ...f, penghasilan_rentang: v }))} />
    </PertanyaanBlok>

    <PertanyaanBlok id="f-bantuan" nomor={2} judul="Apakah keluarga menerima bantuan pemerintah?" bantuan="Pilih semua yang diterima. Kosongkan bila tidak menerima." opsional galat={galat.bantuan}>
      <PilihanChip ganda ariaLabel="Bantuan pemerintah" aksen={aksen} opsi={BANTUAN.map((b) => ({ kode: b.kode, label: `${b.label} · ${b.deskripsi}` }))} nilai={nilai.bantuan} onChange={(v) => ubah((f) => ({ ...f, bantuan: v }))} />
    </PertanyaanBlok>

    <PertanyaanBlok id="f-tanggungan" nomor={3} judul="Berapa orang yang menjadi tanggungan keluarga?" bantuan="Termasuk anak ini dan anggota keluarga yang dibiayai." galat={galat.tanggungan}>
      <PenghitungAngka label="jumlah tanggungan" satuan="orang" aksen={aksen} min={1} max={15} nilai={nilai.tanggungan} onChange={(v) => ubah((f) => ({ ...f, tanggungan: v }))} />
    </PertanyaanBlok>

    <PertanyaanBlok id="f-pekerjaan_ayah" nomor={4} judul="Apa pekerjaan ayah?" galat={galat.pekerjaan_ayah}>
      <PilihPekerjaan label="Pekerjaan ayah" aksen={aksen} opsi={PEKERJAAN_AYAH} nilai={nilai.pekerjaan_ayah} onChange={(v) => ubah((f) => ({ ...f, pekerjaan_ayah: v }))} />
    </PertanyaanBlok>

    <PertanyaanBlok id="f-pekerjaan_ibu" nomor={5} judul="Apa pekerjaan ibu?" galat={galat.pekerjaan_ibu}>
      <PilihPekerjaan label="Pekerjaan ibu" aksen={aksen} opsi={PEKERJAAN_IBU} nilai={nilai.pekerjaan_ibu} onChange={(v) => ubah((f) => ({ ...f, pekerjaan_ibu: v }))} />
    </PertanyaanBlok>
  </>
);

FormEkonomi.propTypes = { nilai: PropTypes.object.isRequired, ubah: PropTypes.func.isRequired, galat: PropTypes.object.isRequired, aksen: PropTypes.string.isRequired };

export default FormEkonomi;
