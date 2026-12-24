// Daftar berkas dan tautan tugas atau jawaban murid. Berkas terkontrol diambil dengan token (axiosInstance) lalu dilihat
// atau diunduh; berkas warisan dan tautan hanya dibuka bila http atau https.
import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import DialogLaporan from 'src/apps/kepala-sekolah/laporan/DialogLaporan';
import useObjectUrl from 'src/hooks/useObjectUrl';
import { ambilBlobBerkas, ekstrakGalatUnduh, unduhBerkas } from 'src/utils/unduhBerkas';
import { formatUkuranBerkas, jenisPratinjau } from 'src/utils/berkas';
import { sumberLampiran } from './aturanBerkas.js';

const Pratinjau = ({ b, onTutup }) => {
  const [hasil, setHasil] = useState({ blob: null, galat: '' });
  const jalur = b.privat.unduh;
  useEffect(() => {
    const pengontrol = new AbortController();
    ambilBlobBerkas(b.privat, { untukPratinjau: true, signal: pengontrol.signal })
      .then((r) => !pengontrol.signal.aborted && setHasil({ blob: r.blob, galat: '' }))
      .catch(async (err) => {
        const info = await ekstrakGalatUnduh(err);
        if (!pengontrol.signal.aborted && !info.dibatalkan) setHasil({ blob: null, galat: info.pesan });
      });
    return () => pengontrol.abort();
    // `privat` dapat berupa objek baru tiap render; alamatnya yang menentukan.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jalur]);
  const src = useObjectUrl(hasil.blob);

  return (
    <DialogLaporan buka onTutup={onTutup} judul={b.nama} lebar={880} kaki={<button type="button" className="btn-s" onClick={onTutup}>Tutup</button>}>
      {hasil.galat && <div className="kx-er" role="alert">{hasil.galat}</div>}
      {!hasil.galat && !src && <span className="sk" style={{ height: 240, borderRadius: 12 }} aria-busy="true" />}
      {src && b.pratinjau === 'gambar' && <img className="tg-pratinjau" src={src} alt={b.nama} />}
      {src && b.pratinjau === 'pdf' && <iframe className="tg-pratinjau tg-pdf" src={src} title={b.nama} />}
    </DialogLaporan>
  );
};
Pratinjau.propTypes = { b: PropTypes.object.isRequired, onTutup: PropTypes.func.isRequired };

const Baris = ({ b, onLihat, onHapus, mati = false }) => {
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState('');
  const unduh = async () => {
    setSibuk(true);
    setGalat('');
    try {
      await unduhBerkas(b.privat);
    } catch (err) {
      setGalat((await ekstrakGalatUnduh(err)).pesan);
    } finally {
      setSibuk(false);
    }
  };
  return (
    <li>
      <span className="tg-nama">
        <b>{b.nama}</b>
        {b.ukuran > 0 && <small>{formatUkuranBerkas(b.ukuran)}</small>}
      </span>
      <span className="tg-tombol">
        {b.privat && b.pratinjau && <button type="button" className="bt tolak" onClick={() => onLihat(b)}>Lihat</button>}
        {b.privat && <button type="button" className="bt" disabled={sibuk} onClick={unduh}>{sibuk ? 'Mengunduh...' : 'Unduh'}</button>}
        {b.url && <a className="bt tg-taut" href={b.url} target="_blank" rel="noopener noreferrer">Buka</a>}
        {!b.privat && !b.url && <small>Tidak dapat dibuka</small>}
        {onHapus && <button type="button" className="bt tolak" disabled={mati} onClick={() => onHapus(b)}>Hapus</button>}
      </span>
      {galat && <span className="tg-galat" role="alert">{galat}</span>}
    </li>
  );
};
Baris.propTypes = { b: PropTypes.object.isRequired, onLihat: PropTypes.func.isRequired, onHapus: PropTypes.func, mati: PropTypes.bool };

const BerkasGuru = ({ lampiran = [], onHapus, mati = false }) => {
  const [lihat, setLihat] = useState(null);
  if (lampiran.length === 0) return null;
  return (
    <>
      <ul className="tg-berkas">
        {lampiran.map((l) => {
          const b = sumberLampiran(l, jenisPratinjau);
          return <Baris key={b.id ?? b.nama} b={b} onLihat={setLihat} onHapus={onHapus} mati={mati} />;
        })}
      </ul>
      {lihat && <Pratinjau key={lihat.id} b={lihat} onTutup={() => setLihat(null)} />}
    </>
  );
};
BerkasGuru.propTypes = { lampiran: PropTypes.array, onHapus: PropTypes.func, mati: PropTypes.bool };

export default BerkasGuru;
