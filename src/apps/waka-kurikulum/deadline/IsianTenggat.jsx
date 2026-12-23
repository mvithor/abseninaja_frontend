// Bagian isian batas yang dipakai dialog tambah dan ubah tenggat, serta dialog setujui buka kunci.
import PropTypes from 'prop-types';
import IkonWaka from '../tampilan/IkonWaka.jsx';

export const TombolCepat = ({ opsi, onPilih, terpilih, mati = false }) => (
  <div className="tg-cepat" role="group" aria-label="Isi tanggal cepat">
    <span>Dari hari ini</span>
    {opsi.map(([hari, label]) => (
      <button
        type="button" key={hari} onClick={() => onPilih(hari)} disabled={mati}
        aria-pressed={terpilih === undefined ? undefined : terpilih === hari}
      >
        {label}
      </button>
    ))}
  </div>
);
TombolCepat.propTypes = {
  opsi: PropTypes.arrayOf(PropTypes.array).isRequired, onPilih: PropTypes.func.isRequired, terpilih: PropTypes.number,
  mati: PropTypes.bool,
};

export const PratinjauBatas = ({ isi }) => (
  <p className={isi?.awas ? 'tg-pra awas' : 'tg-pra'} aria-live="polite" hidden={!isi}>
    {isi && (
      <>
        <IkonWaka nama={isi.awas ? 'alert' : 'gembok'} s={18} w={2} />
        <span>{isi.sebelum}{isi.tebal && <b>{isi.tebal}</b>}{isi.sesudah}</span>
      </>
    )}
  </p>
);
PratinjauBatas.propTypes = {
  isi: PropTypes.shape({ awas: PropTypes.bool, sebelum: PropTypes.string, tebal: PropTypes.string, sesudah: PropTypes.string }),
};

export const GalatDialog = ({ pesan }) => (pesan ? (
  <div className="tg-awas" role="alert">
    <IkonWaka nama="alert" s={20} w={2} />
    <p>{pesan}</p>
  </div>
) : null);
GalatDialog.propTypes = { pesan: PropTypes.string };

// Server menerima keterangan sampai 1000 karakter.
export const KETERANGAN_MAKS = 1000;

export const IsianKeterangan = ({ nilai, onUbah, mati = false }) => (
  <div className="tg-bg">
    <h3><label htmlFor="tf-ket">Keterangan</label> <small>opsional</small></h3>
    <div className="tg-fl">
      <textarea
        id="tf-ket" className="txa" rows={2} maxLength={KETERANGAN_MAKS} value={nilai} disabled={mati}
        onChange={(e) => onUbah(e.target.value)} placeholder="Contoh: untuk seluruh pertemuan semester ganjil"
      />
      <span className="tg-hit">{nilai.length}/{KETERANGAN_MAKS}</span>
    </div>
  </div>
);
IsianKeterangan.propTypes = { nilai: PropTypes.string.isRequired, onUbah: PropTypes.func.isRequired, mati: PropTypes.bool };
