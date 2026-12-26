// Hapus guru pengampu (rancangan "lepas"). Waka: ditahan selama penugasannya masih punya jam di jadwal (server menolaknya).
// Admin: tetap boleh, dengan akibatnya disebut: jam itu tinggal di jadwal tanpa guru.
import PropTypes from 'prop-types';
import { DialogJadwal, TombolBatal } from './Bagian.jsx';
import { jamGuruOffering } from './susun.js';

const BIASA = 'Guru tidak lagi mengampu mapel ini di kelas tersebut. Guru diberi tahu lewat aplikasi.';

const DialogLepasGuru = ({ baris, jadwal, waka = false, sibuk, onTutup, onHapus, onLihatJadwal }) => {
  const jam = jadwal ? jamGuruOffering(jadwal, baris.kode_offering, baris.nama_guru) : 0;
  const tahan = waka && jam > 0;
  let peringatan = '';
  if (!waka && !jadwal) peringatan = 'Jadwal belum dapat diperiksa. Bila guru ini masih punya jam, jam itu tetap ada di jadwal tanpa guru.';
  else if (!waka && jam) {
    peringatan = `Penugasan ini masih punya ${jam} jam di jadwal. Bila dihapus, jam itu tetap ada di jadwal tetapi tanpa guru, `
      + 'dan tidak tampil di jadwal guru mana pun sampai diisi guru lain lewat Jadwal Pelajaran.';
  }
  const lihat = (kelas) => (
    <button type="button" className={`dabt ${kelas}`} onClick={onLihatJadwal} disabled={sibuk}>Lihat jadwal kelas</button>
  );
  return (
    <DialogJadwal
      onTutup={onTutup}
      sibuk={sibuk}
      judul={tahan ? 'Guru belum bisa dihapus' : 'Hapus guru pengampu?'}
      sub={`${baris.nama_mapel} · kelas ${baris.nama_kelas}`}
      kaki={tahan ? (
        <>
          <TombolBatal onClick={onTutup} teks="Tutup" />
          {lihat('utama')}
        </>
      ) : (
        <>
          <TombolBatal onClick={onTutup} disabled={sibuk} />
          {peringatan && lihat('lunak')}
          <button type="button" className="dabt tg-bahaya" onClick={onHapus} disabled={sibuk}>
            {sibuk ? 'Menyimpan...' : 'Hapus'}
          </button>
        </>
      )}
    >
      <p className="js-pt">
        {tahan ? `Penugasan ini masih punya ${jam} jam di jadwal. Kosongkan jamnya dulu, atau ganti gurunya.` : BIASA}
      </p>
      {peringatan && <p className="js-pt" role="alert">{peringatan}</p>}
    </DialogJadwal>
  );
};

DialogLepasGuru.propTypes = {
  baris: PropTypes.object.isRequired, jadwal: PropTypes.array, waka: PropTypes.bool, sibuk: PropTypes.bool,
  onTutup: PropTypes.func.isRequired, onHapus: PropTypes.func.isRequired, onLihatJadwal: PropTypes.func.isRequired,
};

export default DialogLepasGuru;
