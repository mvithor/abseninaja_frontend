// Menentukan pemakaian di LAD untuk penilaian yang sudah tersimpan (tugas terbit atau sesi penilaian), termasuk bila TP
// kelas lain tidak cocok atau penautan sebelumnya gagal. Daftar TP dimuat saat dialog dibuka.
import { useState } from 'react';
import PropTypes from 'prop-types';
import DialogLaporan from 'src/apps/kepala-sekolah/laporan/DialogLaporan';
import PemakaianPenilaian from './PemakaianPenilaian';
import usePilihanTp from './usePilihanTp';
import { PEMAKAIAN_AWAL, pemakaianLengkap } from './aturanPemakaian.js';
import { uraiGalatNilai } from './galatPenilaian.js';
import { tautkanPenilaian } from './tautkan.js';

const Isi = ({ api, userId, offeringId, asal, asalRef, kelas = '', awal = PEMAKAIAN_AWAL, onTutup, onSelesai }) => {
  const [nilai, setNilai] = useState(awal);
  const [sibuk, setSibuk] = useState(false);
  const [hasil, setHasil] = useState(null);
  const tp = usePilihanTp(api, userId, offeringId);
  const u = tp.error ? uraiGalatNilai(tp.error) : null;
  const tanpaLad = u && ['akses', 'hilang', 'belum_ada'].includes(u.jenis);

  const kirim = async (konfirmasiTimpa = false) => {
    setSibuk(true);
    setHasil(null);
    const h = await tautkanPenilaian({ api, offeringId, asal, asalRef, pemakaian: nilai, konfirmasiTimpa });
    setSibuk(false);
    if (h.status === 'tertaut') {
      onSelesai(h);
      onTutup();
      return;
    }
    setHasil(h.status === 'pilih_tp' ? { status: 'gagal', pesan: 'Pilih TP untuk kelas ini.' } : h);
  };

  const manual = hasil?.status === 'konfirmasi';

  return (
    <DialogLaporan
      buka onTutup={onTutup} judul="Pemakaian di LAD" keterangan={kelas}
      kaki={manual ? (
        <>
          <button type="button" className="btn-s" disabled={sibuk} onClick={onTutup}>Jangan tautkan</button>
          <button type="button" className="btn-p" disabled={sibuk} onClick={() => kirim(true)}>Timpa dan tautkan</button>
        </>
      ) : (
        <>
          <button type="button" className="btn-s" disabled={sibuk} onClick={onTutup}>Tutup</button>
          <button type="button" className="btn-p" disabled={sibuk || !tp.data?.tersedia || nilai.pilihan === 'NANTI' || !pemakaianLengkap(nilai)} onClick={() => kirim()}>
            {sibuk ? 'Menautkan...' : 'Simpan pemakaian'}
          </button>
        </>
      )}
    >
      {manual ? (
        <p className="pn-ket">{`${hasil.jumlah} isian yang diketik di LAD akan diganti angka dari penilaian ini.`}</p>
      ) : (
        <>
          {tanpaLad && <p className="pn-ket">LAD tidak tersedia untuk kelas atau akun ini.</p>}
          <PemakaianPenilaian pilihanTp={tp.data} memuat={tp.isLoading} galat={tp.error} onUlang={() => tp.refetch()} nilai={nilai} onUbah={setNilai} mati={sibuk} />
          {hasil?.status === 'gagal' && <div className="kx-er pn-pesan" role="alert">{hasil.pesan}</div>}
          {hasil?.status === 'tanpa_kelas' && <p className="pn-ket">Kelas ini belum ada di LAD.</p>}
        </>
      )}
    </DialogLaporan>
  );
};

const bentuk = {
  api: PropTypes.object.isRequired,
  userId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  offeringId: PropTypes.string.isRequired,
  asal: PropTypes.oneOf(['TUGAS_MAPEL', 'PENILAIAN_LANGSUNG']).isRequired,
  asalRef: PropTypes.string.isRequired,
  kelas: PropTypes.string,
  awal: PropTypes.object,
  onTutup: PropTypes.func.isRequired,
  onSelesai: PropTypes.func.isRequired,
};
Isi.propTypes = bentuk;

/** Dipasang hanya saat dibuka, jadi pilihan dan daftar TP tidak terbawa dari penilaian lain. */
const DialogPemakaian = ({ buka, ...lain }) => (buka ? <Isi {...lain} /> : null);
DialogPemakaian.propTypes = { buka: PropTypes.bool.isRequired };

export default DialogPemakaian;
