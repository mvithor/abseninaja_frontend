import { useState } from 'react';
import PropTypes from 'prop-types';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import DialogWaka from '../../tampilan/DialogWaka.jsx';
import { GalatDialog } from '../../deadline/IsianTenggat.jsx';
import { badanTolak, CATATAN_MAKS, urlTolak } from './antreanBukaKunci.js';
import IkhtisarPermintaan from './IkhtisarPermintaan.jsx';
import { useKeputusan } from './useKeputusan';
import '../../deadline/tenggat.css';
import './bukaKunci.css';

const DialogTolak = ({ target, semester, timezone, onClose, onSelesai, onDitutup }) => {
  const zonaSekolah = useSchoolTimezone();
  const [catatan, setCatatan] = useState('');
  const { kirim, galat, sibuk } = useKeputusan({
    url: urlTolak(target.id),
    pesanSukses: 'Permintaan ditolak',
    onSelesai: () => onSelesai('Permintaan ditolak', 'Guru diberi tahu.'),
    onDitutup,
  });

  return (
    <DialogWaka
      buka garis lebar={560} sibuk={sibuk} onTutup={onClose} kelas="wk-bk"
      judul="Tolak permintaan?" sub={semester && `Semester ${semester}`}
      kaki={(
        <>
          <button type="button" className="dabt lunak" data-tutup onClick={onClose} disabled={sibuk}>Batal</button>
          <button type="button" className="dabt tg-bahaya" onClick={() => kirim(badanTolak(catatan))} disabled={sibuk}>
            {sibuk ? 'Menyimpan...' : 'Tolak permintaan'}
          </button>
        </>
      )}
    >
      <IkhtisarPermintaan butir={target} timezone={timezone || zonaSekolah} />
      <div className="tg-bg">
        <h3><label htmlFor="catatan">Catatan untuk guru</label> <small>opsional</small></h3>
        <div className="tg-fl">
          <textarea
            id="catatan" className="txa" rows={3} maxLength={CATATAN_MAKS} value={catatan}
            onChange={(e) => setCatatan(e.target.value)} placeholder="Contoh: lengkapi berkas dulu, lalu ajukan lagi"
          />
          <span className="tg-hit">{catatan.length}/{CATATAN_MAKS}</span>
        </div>
        <p className="bk-ket">Catatan ini terlihat oleh guru.</p>
      </div>
      <GalatDialog pesan={galat} />
    </DialogWaka>
  );
};

DialogTolak.propTypes = {
  target: PropTypes.shape({
    id: PropTypes.string.isRequired,
    alasan: PropTypes.string,
    guru: PropTypes.object,
    mapel: PropTypes.object,
    kelas: PropTypes.object,
    jenis: PropTypes.object,
    dokumen: PropTypes.object,
  }).isRequired,
  semester: PropTypes.string,
  timezone: PropTypes.string,
  onClose: PropTypes.func.isRequired,
  onSelesai: PropTypes.func.isRequired,
  onDitutup: PropTypes.func.isRequired,
};

export default DialogTolak;
