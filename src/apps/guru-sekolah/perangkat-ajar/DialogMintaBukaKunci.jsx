// Dialog "Minta buka kunci" (rancangan gpKunci): dokumen, alasan, dan keterangan ke mana permintaan dikirim. Kalimat
// penutup rancangan ("diberi tahu setelah keputusan") diganti: web tidak mengirim pemberitahuan, keputusan dibaca di daftar.
import { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import DialogLaporan from 'src/apps/kepala-sekolah/laporan/DialogLaporan';
import { formatTanggalWaktu, labelPenugasan } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { alasanSah, ALASAN_MAKS, PESAN_ALASAN, pesanGalatBukaKunci } from 'src/components/perangkat-ajar/permintaanBukaKunci';
import IkonGuru from '../desain/IkonGuru';
import { useKirimBukaKunci } from './useBukaKunci';
import 'src/apps/kepala-sekolah/desain/dasar.css';
import 'src/apps/kepala-sekolah/desain/dasar2.css';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/kx2.css';
import 'src/apps/kepala-sekolah/desain/pg.css';
import 'src/apps/kepala-sekolah/desain/ph.css';
import '../desain/guru.css';
import './perangkat.css';

// `target` = { penugasan, dokumen }; induk memberi `key` per dokumen.
const DialogMintaBukaKunci = ({ target, timezone, onClose, onSelesai }) => {
  const [alasan, setAlasan] = useState('');
  const [galat, setGalat] = useState('');
  const kirim = useKirimBukaKunci();
  const mengirimRef = useRef(false);
  const { penugasan, dokumen } = target;
  const sasaran = labelPenugasan(penugasan).replace(' · ', ' ');
  const tutup = () => { if (!kirim.isPending) onClose(); };
  const ajukan = () => {
    if (mengirimRef.current) return;
    if (!alasanSah(alasan)) {
      setGalat(PESAN_ALASAN);
      return;
    }
    setGalat('');
    mengirimRef.current = true;
    kirim.mutate({ dokumenId: dokumen.id, alasan: alasan.trim() }, {
      onSuccess: () => {
        mengirimRef.current = false;
        onSelesai(`Permintaan dikirim ke Waka Kurikulum untuk membuka kunci ${dokumen.jenis?.label} ${sasaran}.`);
      },
      onError: (error) => {
        mengirimRef.current = false;
        setGalat(pesanGalatBukaKunci(error).pesan);
      },
    });
  };

  return (
    <DialogLaporan
      buka
      onTutup={tutup}
      judul="Minta buka kunci"
      keterangan={`${dokumen.jenis?.label}, ${sasaran}`}
      kaki={(
        <>
          <button type="button" className="btn-t" style={{ marginLeft: 'auto' }} onClick={tutup} disabled={kirim.isPending}>Batal</button>
          <button type="button" className="btn-p" onClick={ajukan} disabled={kirim.isPending}>
            {kirim.isPending ? 'Mengirim...' : 'Kirim permintaan'}
          </button>
        </>
      )}
    >
      <div className="gr-ud">
        <p className="in">
          <b>{dokumen.jenis?.label}</b>
          <span>{`${labelPenugasan(penugasan)} · tenggat ${dokumen.deadline ? formatTanggalWaktu(dokumen.deadline, timezone) : '-'}`}</span>
        </p>
        <label className="pg-fa">
          Alasan meminta buka kunci
          <textarea
            rows={3}
            maxLength={ALASAN_MAKS}
            value={alasan}
            placeholder="Contoh: berkas baru selesai direvisi bersama tim mapel"
            onChange={(e) => { setAlasan(e.target.value); setGalat(''); }}
          />
        </label>
        {galat && <p className="ph-er" role="alert">{galat}</p>}
        <div className="kx-nt" style={{ marginTop: 16 }}>
          <IkonGuru nama="info" s={16} />
          <span>Permintaan dikirim ke Waka Kurikulum. Keputusannya tampil di halaman ini.</span>
        </div>
      </div>
    </DialogLaporan>
  );
};

DialogMintaBukaKunci.propTypes = {
  target: PropTypes.shape({ penugasan: PropTypes.object.isRequired, dokumen: PropTypes.object.isRequired }).isRequired,
  timezone: PropTypes.string.isRequired,
  onClose: PropTypes.func.isRequired,
  onSelesai: PropTypes.func.isRequired,
};

export default DialogMintaBukaKunci;
