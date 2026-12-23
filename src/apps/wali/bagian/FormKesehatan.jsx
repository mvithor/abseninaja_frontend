import { useState } from 'react';
import PropTypes from 'prop-types';
import { IconPlus } from '@tabler/icons-react';
import PertanyaanBlok from '../masukan/PertanyaanBlok';
import PilihanKartu from '../masukan/PilihanKartu';
import PilihanSegmen from '../masukan/PilihanSegmen';
import KolomTeks from '../masukan/KolomTeks';
import { GOLONGAN_DARAH, KONDISI_UMUM, STATUS_KESEHATAN } from 'src/components/wali-data/waliConfig';

const FormKesehatan = ({ nilai, ubah, galat }) => {
  const [lain, setLain] = useState('');
  const tidakSehat = nilai.status && nilai.status !== 'sehat';
  // Kondisi yang ditulis sendiri ikut tampil sebagai pilihan tercentang.
  const opsiKondisi = [...KONDISI_UMUM, ...(nilai.kondisi || []).filter((k) => !KONDISI_UMUM.includes(k))].map((k) => ({ kode: k, label: k }));
  const tambah = () => {
    const k = lain.trim();
    if (!k) return;
    ubah((f) => ({ ...f, kondisi: [...new Set([...(f.kondisi || []), k])] }));
    setLain('');
  };

  return (
    <section className="dakl">
      <div className="dafg">
        <PertanyaanBlok id="f-status" grup penuh judul="Kondisi kesehatan anak" galat={galat.status}>
          <PilihanKartu ariaLabel="Kondisi kesehatan anak" opsi={STATUS_KESEHATAN} nilai={nilai.status} onChange={(v) => ubah((f) => ({ ...f, status: v, kondisi: v === 'sehat' ? [] : f.kondisi }))} />
        </PertanyaanBlok>

        {tidakSehat && (
          <PertanyaanBlok id="f-kondisi" grup penuh judul="Yang perlu diperhatikan" bantuan="Pilih semua yang sesuai, atau tulis sendiri" galat={galat.kondisi}>
            <PilihanKartu ganda ariaLabel="Kondisi kesehatan" opsi={opsiKondisi} nilai={nilai.kondisi} onChange={(v) => ubah((f) => ({ ...f, kondisi: v }))} />
            <div className="dalagi">
              <KolomTeks label="Kondisi lain" placeholder="Tulis kondisi lain" maks={60} nilai={lain} onChange={setLain} />
              <button type="button" className="btn-s" onClick={tambah} disabled={!lain.trim()}>
                <IconPlus size={16} aria-hidden="true" />
                Tambah
              </button>
            </div>
          </PertanyaanBlok>
        )}

        <PertanyaanBlok id="f-golongan_darah" grup penuh judul="Golongan darah" galat={galat.golongan_darah}>
          <PilihanSegmen ariaLabel="Golongan darah" opsi={GOLONGAN_DARAH} nilai={nilai.golongan_darah} onChange={(v) => ubah((f) => ({ ...f, golongan_darah: v }))} />
        </PertanyaanBlok>

        <PertanyaanBlok id="f-alergi" htmlFor="i-alergi" penuh judul="Alergi" bantuan="Boleh dikosongkan" galat={galat.alergi}>
          <KolomTeks id="i-alergi" label="Alergi" placeholder="Contoh: udang, obat penisilin" maks={200} multiline galat={galat.alergi} nilai={nilai.alergi} onChange={(v) => ubah((f) => ({ ...f, alergi: v }))} />
        </PertanyaanBlok>
      </div>
    </section>
  );
};

FormKesehatan.propTypes = { nilai: PropTypes.object.isRequired, ubah: PropTypes.func.isRequired, galat: PropTypes.object.isRequired };

export default FormKesehatan;
