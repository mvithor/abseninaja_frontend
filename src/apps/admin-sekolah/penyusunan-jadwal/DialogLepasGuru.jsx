// Hapus guru pengampu (rancangan "lepas"): ditahan selama penugasannya masih punya jam di jadwal.
import PropTypes from 'prop-types';
import { DialogJadwal, TombolBatal } from './Bagian.jsx';
import { jamGuruOffering } from './susun.js';

const DialogLepasGuru = ({ baris, jadwal, sibuk, onTutup, onHapus, onLihatJadwal }) => {
  const jam = jadwal ? jamGuruOffering(jadwal, baris.kode_offering, baris.nama_guru) : 0;
  return (
    <DialogJadwal
      onTutup={onTutup}
      judul={jam ? 'Guru belum bisa dihapus' : 'Hapus guru pengampu?'}
      sub={`${baris.nama_mapel} · kelas ${baris.nama_kelas}`}
      kaki={jam ? (
        <>
          <TombolBatal onClick={onTutup} teks="Tutup" />
          <button type="button" className="dabt utama" onClick={onLihatJadwal}>Lihat jadwal kelas</button>
        </>
      ) : (
        <>
          <TombolBatal onClick={onTutup} disabled={sibuk} />
          <button type="button" className="dabt tg-bahaya" onClick={onHapus} disabled={sibuk}>Hapus</button>
        </>
      )}
    >
      <p className="js-pt">
        {jam
          ? `Penugasan ini masih punya ${jam} jam di jadwal. Kosongkan jamnya dulu, atau ganti gurunya.`
          : 'Guru tidak lagi mengampu mapel ini di kelas tersebut. Guru diberi tahu lewat aplikasi.'}
      </p>
    </DialogJadwal>
  );
};

DialogLepasGuru.propTypes = {
  baris: PropTypes.object.isRequired, jadwal: PropTypes.array, sibuk: PropTypes.bool, onTutup: PropTypes.func.isRequired,
  onHapus: PropTypes.func.isRequired, onLihatJadwal: PropTypes.func.isRequired,
};

export default DialogLepasGuru;
