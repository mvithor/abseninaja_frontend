// Hasil per kelas sesudah kirim: yang berhasil, yang gagal (bisa diulang lewat tombol kirim), dan tautan LAD yang masih
// perlu keputusan guru.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { RUTE_TUGAS_RINCIAN } from 'src/theme/admin/rute';
import KartuGuru from 'src/apps/guru-sekolah/desain/KartuGuru';
import DialogPemakaian from '../penilaian-bersama/DialogPemakaian';
import BerkasGuru from './BerkasGuru';
import { adaTertinggal, perluTindakan, ringkasKelas } from './kirimKelas.js';

const teksTautan = (t) => {
  if (!t) return '';
  if (t.status === 'tertaut') return 'Sudah masuk ke LAD.';
  if (t.status === 'tanpa_kelas') return 'Kelas ini belum ada di LAD.';
  if (t.status === 'konfirmasi') return `Belum masuk ke LAD: ${t.jumlah} isian di LAD akan tertimpa, perlu persetujuan.`;
  if (t.status === 'pilih_tp') return 'Belum masuk ke LAD: TP kelas ini berbeda, pilih TP-nya.';
  if (t.status === 'gagal') return `Belum masuk ke LAD. ${t.pesan}`;
  return '';
};

const HasilKirim = ({ daftar, namaKelas, api, userId, pemakaian, sibuk, onTertaut, onHapus }) => {
  const [atur, setAtur] = useState(null);
  return (
    <KartuGuru id="tg-hasil" judul="Hasil kirim">
      <ul className="gr-tl" aria-live="polite">
        {daftar.map((k) => (
          <li key={k.offeringId}>
            <span className="nm">
              <b>{namaKelas(k.offeringId)}</b>
              <small className={k.galat ? 'cat' : undefined}>{ringkasKelas(k)}</small>
              {k.tautan && <small>{teksTautan(k.tautan)}</small>}
            </span>
            <span className="rt">
              {perluTindakan(k) && <button type="button" className="bt" disabled={sibuk} onClick={() => setAtur(k)}>Atur pemakaian</button>}
              {/* Tautan, bukan navigate: penahan pergi menangkapnya bila masih ada kelas yang belum terkirim. */}
              {k.id && !sibuk && <Link className="bt tolak tg-taut" to={`${RUTE_TUGAS_RINCIAN}?id=${encodeURIComponent(k.id)}`}>Buka tugas</Link>}
            </span>
          </li>
        ))}
      </ul>
      {daftar.filter(adaTertinggal).map((k) => (
        <div key={k.offeringId}>
          <p className="pn-ket">{`Lampiran di draf ${namaKelas(k.offeringId)} di luar berkas yang dipilih:`}</p>
          <BerkasGuru lampiran={k.tertinggal} mati={sibuk} onHapus={(b) => onHapus(k, b)} />
        </div>
      ))}
      <DialogPemakaian
        buka={Boolean(atur)} api={api} userId={userId} offeringId={atur?.offeringId ?? ''} asal="TUGAS_MAPEL" asalRef={atur?.id ?? ''}
        kelas={atur ? namaKelas(atur.offeringId) : ''}
        // Dialog menyesuaikan TP yang dibawa ke TP kelas itu.
        awal={pemakaian}
        onTutup={() => setAtur(null)}
        onSelesai={(tautan) => onTertaut(atur.offeringId, tautan)}
      />
    </KartuGuru>
  );
};

HasilKirim.propTypes = {
  daftar: PropTypes.array.isRequired,
  namaKelas: PropTypes.func.isRequired,
  api: PropTypes.object.isRequired,
  userId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  pemakaian: PropTypes.object.isRequired,
  sibuk: PropTypes.bool.isRequired,
  onTertaut: PropTypes.func.isRequired,
  onHapus: PropTypes.func.isRequired,
};

export default HasilKirim;
