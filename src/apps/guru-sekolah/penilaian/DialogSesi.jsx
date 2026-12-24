// Ubah judul atau tanggal satu sesi, dan hapus sesi yang belum bernilai. Server yang memutuskan boleh tidaknya; pesannya
// ditampilkan apa adanya.
import { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import DialogLaporan from 'src/apps/kepala-sekolah/laporan/DialogLaporan';
import PemilihTanggal from 'src/components/forms/pemilih/PemilihTanggal';
import { tanggalKeYMD, ymdKeTanggal } from 'src/components/forms/pemilih/formatPemilih';
import { rekamSesi } from 'src/utils/cacheSesi';
import { uraiGalatNilai } from '../penilaian-bersama/galatPenilaian';
import { periksaUbah, pesanLayar, ubahanSesi } from './aturanSesi';

/** Satu kiriman pada satu waktu; jawaban untuk sesi masuk lain diabaikan. */
const useKirim = (onSelesai) => {
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState('');
  const ref = useRef(false);
  const kirim = async (fn) => {
    if (ref.current) return;
    ref.current = true;
    setSibuk(true);
    setGalat('');
    const masihSah = rekamSesi();
    try {
      await fn({ sesiMasihSama: masihSah });
      if (masihSah()) onSelesai();
    } catch (err) {
      if (masihSah()) setGalat(pesanLayar(uraiGalatNilai(err)));
    } finally {
      ref.current = false;
      setSibuk(false);
    }
  };
  return { sibuk, galat, kirim, setGalat };
};

export const DialogUbahSesi = ({ api, sesi, hariIni, onSelesai, onTutup }) => {
  const [judul, setJudul] = useState(sesi.judul ?? '');
  const [tanggal, setTanggal] = useState(() => ymdKeTanggal(sesi.tanggal));
  const { sibuk, galat, kirim, setGalat } = useKirim(onSelesai);
  const simpan = () => {
    const isian = { judul, tanggal: tanggalKeYMD(tanggal) };
    const salah = periksaUbah(sesi, isian, hariIni);
    if (salah) { setGalat(salah); return; }
    const ubah = ubahanSesi(sesi, isian);
    if (!ubah) { onTutup(); return; }
    kirim((konfig) => api.ubahPenilaian(sesi.penilaian_id, ubah, konfig));
  };
  return (
    <DialogLaporan
      buka onTutup={() => !sibuk && onTutup()} judul="Ubah penilaian" keterangan="Hanya judul dan tanggal yang bisa diubah."
      kaki={(
        <>
          <button type="button" className="btn-s" disabled={sibuk} onClick={onTutup}>Batal</button>
          <button type="button" className="btn-p" disabled={sibuk} onClick={simpan}>{sibuk ? 'Menyimpan...' : 'Simpan'}</button>
        </>
      )}
    >
      <div className="pn-form">
        <label className="pn-bidang">
          <span>Judul</span>
          <input className="inp" type="text" maxLength={255} value={judul} disabled={sibuk} onChange={(e) => setJudul(e.target.value)} />
        </label>
        <Box sx={{ '& input': { boxSizing: 'content-box' } }}>
          <PemilihTanggal id="pn-ubah-tanggal" label="Tanggal pelaksanaan" value={tanggal} onChange={setTanggal} maxDate={ymdKeTanggal(hariIni)} disabled={sibuk} />
        </Box>
        {galat && <div className="kx-er" role="alert">{galat}</div>}
      </div>
    </DialogLaporan>
  );
};

DialogUbahSesi.propTypes = {
  api: PropTypes.object.isRequired,
  sesi: PropTypes.shape({ penilaian_id: PropTypes.string, judul: PropTypes.string, tanggal: PropTypes.string }).isRequired,
  hariIni: PropTypes.string.isRequired,
  onSelesai: PropTypes.func.isRequired,
  onTutup: PropTypes.func.isRequired,
};

export const DialogHapusSesi = ({ api, sesi, onSelesai, onTutup }) => {
  const { sibuk, galat, kirim } = useKirim(onSelesai);
  return (
    <DialogLaporan
      buka onTutup={() => !sibuk && onTutup()} judul="Hapus penilaian?"
      keterangan={`"${sesi.judul}" untuk kelas ${sesi.kelas?.nama_kelas ?? '-'} dihapus. Sesi ini belum berisi nilai.`}
      kaki={(
        <>
          <button type="button" className="btn-s" disabled={sibuk} onClick={onTutup}>Batal</button>
          <button type="button" className="btn-p" disabled={sibuk} onClick={() => kirim((konfig) => api.hapusPenilaian(sesi.penilaian_id, konfig))}>
            {sibuk ? 'Menghapus...' : 'Hapus'}
          </button>
        </>
      )}
    >
      {galat && <div className="kx-er" role="alert">{galat}</div>}
    </DialogLaporan>
  );
};

DialogHapusSesi.propTypes = {
  api: PropTypes.object.isRequired,
  sesi: PropTypes.shape({ penilaian_id: PropTypes.string, judul: PropTypes.string, kelas: PropTypes.object }).isRequired,
  onSelesai: PropTypes.func.isRequired,
  onTutup: PropTypes.func.isRequired,
};
