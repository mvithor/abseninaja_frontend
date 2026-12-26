import PropTypes from 'prop-types';
import PertanyaanBlok from '../masukan/PertanyaanBlok';
import PilihanDaftar from '../masukan/PilihanDaftar';
import PilihanKartu from '../masukan/PilihanKartu';
import PenghitungAngka from '../masukan/PenghitungAngka';
import PilihPekerjaan from '../masukan/PilihPekerjaan';
import { BANTUAN, PEKERJAAN_AYAH, PEKERJAAN_IBU, PENGHASILAN } from 'src/components/wali-data/waliConfig';

const FormEkonomi = ({ nilai, ubah, galat }) => (
  <>
    <section className="dakl">
      <h2>Keuangan keluarga</h2>
      <div className="dafg">
        <PertanyaanBlok id="f-penghasilan_rentang" htmlFor="i-penghasilan_rentang" judul="Penghasilan keluarga per bulan" bantuan="Gabungan ayah dan ibu" galat={galat.penghasilan_rentang}>
          <PilihanDaftar id="i-penghasilan_rentang" label="Penghasilan keluarga per bulan" opsi={PENGHASILAN} nilai={nilai.penghasilan_rentang} galat={galat.penghasilan_rentang} onChange={(v) => ubah((f) => ({ ...f, penghasilan_rentang: v }))} />
        </PertanyaanBlok>

        <PertanyaanBlok id="f-tanggungan" htmlFor="i-tanggungan" judul="Jumlah tanggungan" bantuan="Termasuk anak ini" galat={galat.tanggungan}>
          <PenghitungAngka id="i-tanggungan" label="jumlah tanggungan" satuan="orang" min={1} max={15} nilai={nilai.tanggungan} galat={galat.tanggungan} onChange={(v) => ubah((f) => ({ ...f, tanggungan: v }))} />
        </PertanyaanBlok>

        <PertanyaanBlok id="f-bantuan" grup penuh judul="Bantuan pemerintah" bantuan="Boleh dikosongkan" galat={galat.bantuan}>
          <PilihanKartu ganda ariaLabel="Bantuan pemerintah" opsi={BANTUAN} nilai={nilai.bantuan} onChange={(v) => ubah((f) => ({ ...f, bantuan: v }))} />
        </PertanyaanBlok>
      </div>
    </section>

    <section className="dakl">
      <h2>Pekerjaan orang tua</h2>
      <div className="dafg">
        <PertanyaanBlok id="f-pekerjaan_ayah" htmlFor="i-pekerjaan_ayah" judul="Pekerjaan ayah" galat={galat.pekerjaan_ayah}>
          <PilihPekerjaan id="i-pekerjaan_ayah" label="Pekerjaan ayah" opsi={PEKERJAAN_AYAH} nilai={nilai.pekerjaan_ayah} galat={galat.pekerjaan_ayah} onChange={(v) => ubah((f) => ({ ...f, pekerjaan_ayah: v }))} />
        </PertanyaanBlok>

        <PertanyaanBlok id="f-pekerjaan_ibu" htmlFor="i-pekerjaan_ibu" judul="Pekerjaan ibu" galat={galat.pekerjaan_ibu}>
          <PilihPekerjaan id="i-pekerjaan_ibu" label="Pekerjaan ibu" opsi={PEKERJAAN_IBU} nilai={nilai.pekerjaan_ibu} galat={galat.pekerjaan_ibu} onChange={(v) => ubah((f) => ({ ...f, pekerjaan_ibu: v }))} />
        </PertanyaanBlok>
      </div>
    </section>
  </>
);

FormEkonomi.propTypes = { nilai: PropTypes.object.isRequired, ubah: PropTypes.func.isRequired, galat: PropTypes.object.isRequired };

export default FormEkonomi;
