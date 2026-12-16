// Catatan di atas daftar (rancangan gpCall): tenggat terdekat, dokumen terkunci, semester arsip. Ditambah dua catatan yang
// tidak ada di rancangan karena keadaannya baru: kunci dibuka Waka, dan draf yang menunggu Finalisasi.
// "Minta buka kunci" pada catatan terkunci hanya bila `onMinta` diberikan (server mendukung dan ada yang bisa diminta).
import PropTypes from 'prop-types';
import { formatTanggalWaktu, labelPenugasan, sisaWaktuDeadline } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { TiGuru } from '../desain/IkonGuru';

const Catatan = ({ ikon, kelas = '', children, aksi }) => (
  <div className={`gp-note ${kelas}`.trim()}>
    <TiGuru nama={ikon} />
    <p>{children}</p>
    {aksi}
  </div>
);
Catatan.propTypes = { ikon: PropTypes.string.isRequired, kelas: PropTypes.string, children: PropTypes.node, aksi: PropTypes.node };

const CatatanPerangkat = ({
  arsip, semesterLabel, tenggat, terkunci, kunciDibuka, draf, bisaFinalisasi, onFinalisasi, timezone, now,
  onMinta = undefined,
}) => {
  if (arsip) {
    return (
      <div className="gp-notes">
        <Catatan ikon="lock" kelas="mute">
          Semester <b>{semesterLabel}</b> sudah berakhir. Dokumen hanya bisa dilihat; unggahan tidak bisa diubah lagi.
        </Catatan>
      </div>
    );
  }
  const adaCatatan = tenggat || terkunci > 0 || kunciDibuka > 0 || (bisaFinalisasi && draf > 0);
  if (!adaCatatan) return null;
  return (
    <div className="gp-notes">
      {tenggat && (
        <Catatan ikon="hg">
          Tenggat terdekat: <b>{tenggat.dokumen.jenis?.label} · {labelPenugasan(tenggat.penugasan).replace(' · ', ' ')}</b>, {formatTanggalWaktu(tenggat.dokumen.deadline, timezone)} ({sisaWaktuDeadline(tenggat.dokumen.deadline, now)}).
        </Catatan>
      )}
      {kunciDibuka > 0 && (
        <Catatan ikon="upl">
          Waka Kurikulum membuka kunci unggah untuk <b>{kunciDibuka} perangkat ajar</b> yang sudah melewati tenggat. Unggah sebelum batas waktunya berakhir.
        </Catatan>
      )}
      {bisaFinalisasi && draf > 0 && (
        <Catatan
          ikon="snd"
          kelas="strong"
          aksi={<button type="button" className="bt" onClick={onFinalisasi}>Finalisasi</button>}
        >
          <b>{draf} perangkat ajar</b> tersimpan sebagai draf dan belum dikirim ke Waka Kurikulum.
        </Catatan>
      )}
      {terkunci > 0 && (
        <Catatan
          ikon="lock"
          kelas="strong"
          aksi={onMinta && <button type="button" className="bt" onClick={onMinta}>Minta buka kunci</button>}
        >
          <b>{terkunci} perangkat ajar</b> belum diunggah dan sudah terkunci karena tenggat lewat. Hubungi Waka Kurikulum bila perlu dibuka kembali.
        </Catatan>
      )}
    </div>
  );
};

CatatanPerangkat.propTypes = {
  arsip: PropTypes.bool,
  semesterLabel: PropTypes.string,
  tenggat: PropTypes.shape({ dokumen: PropTypes.object, penugasan: PropTypes.object }),
  terkunci: PropTypes.number,
  kunciDibuka: PropTypes.number,
  draf: PropTypes.number,
  bisaFinalisasi: PropTypes.bool,
  onFinalisasi: PropTypes.func,
  onMinta: PropTypes.func,
  timezone: PropTypes.string.isRequired,
  now: PropTypes.instanceOf(Date).isRequired,
};

export default CatatanPerangkat;
