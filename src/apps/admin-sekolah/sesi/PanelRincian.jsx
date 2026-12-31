// Panel samping rincian satu sesi (kulitnya PanelSamping.jsx). Kontrak props:
//   sesiId    sesi yang dibuka; null = panel tertutup
//   tanggal   'YYYY-MM-DD' sesi itu
//   sesiAwal  baris daftar untuk kepala panel sebelum rincian tiba; boleh null
//   meta      meta daftar (zona, jam server, hari ini); boleh null
//   onTutup   menutup panel
// Toast tetap tampil di samping panel (ToastSesi.jsx). Isi dan permintaannya ada di rincian/LembarRincian.jsx.
// Nama murid dan isi jurnal hanya ditampilkan: jangan ke log, URL, penyimpanan, atau telemetri.
import { useState } from 'react';
import PropTypes from 'prop-types';
import PanelSamping from './PanelSamping.jsx';
import { bentukMeta, bentukSesi } from './bentuk.js';
import LembarRincian, { ID_JUDUL, ID_KETERANGAN } from './rincian/LembarRincian.jsx';

const PanelRincian = ({ sesiId = null, tanggal, sesiAwal = null, meta = null, onTutup }) => {
  const buka = Boolean(sesiId);

  // Saat menutup `sesiId` sudah null: isi terakhir disimpan supaya tetap tampil selama transisi keluar.
  const [tersimpan, setTersimpan] = useState(null);
  const kini = buka ? { sesiId, tanggal, sesiAwal, meta } : null;
  if (kini && Object.keys(kini).some((k) => tersimpan?.[k] !== kini[k])) setTersimpan(kini);
  const isi = kini ?? tersimpan;

  return (
    <PanelSamping buka={buka} onTutup={onTutup} labelledby={ID_JUDUL} describedby={ID_KETERANGAN}>
      {isi && <LembarRincian key={isi.sesiId} {...isi} onTutup={onTutup} />}
    </PanelSamping>
  );
};

PanelRincian.propTypes = {
  sesiId: PropTypes.string,
  tanggal: PropTypes.string.isRequired,
  sesiAwal: bentukSesi,
  meta: bentukMeta,
  onTutup: PropTypes.func.isRequired,
};

export default PanelRincian;
