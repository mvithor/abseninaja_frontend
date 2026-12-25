// Menentukan pemakaian di LAD untuk penilaian yang sudah tersimpan (tugas terbit atau sesi penilaian), termasuk bila TP
// kelas lain tidak cocok atau penautan sebelumnya gagal. Daftar TP dan tautan yang berlaku dimuat saat dialog dibuka.
// Selama tautan yang berlaku belum terbaca, tidak ada yang bisa disimpan: pilihan lama tidak boleh tertimpa diam-diam.
import { useState } from 'react';
import PropTypes from 'prop-types';
import DialogLaporan from 'src/apps/kepala-sekolah/laporan/DialogLaporan';
import { teksTautan } from 'src/apps/guru-lad/nilai-aplikasi/aturan';
import { rekamSesi } from 'src/utils/cacheSesi';
import PemakaianPenilaian from './PemakaianPenilaian';
import usePilihanTp from './usePilihanTp';
import useTautanBerlaku from './useTautanBerlaku';
import {
  akibatGanti, butirPemakaian, PEMAKAIAN_AWAL, pemakaianDariTautan, pemakaianLengkap, pemakaianUntukKelas, tautanBerubah,
} from './aturanPemakaian.js';
import { uraiGalatNilai } from './galatPenilaian.js';
import { tautkanPenilaian } from './tautkan.js';

const Isi = ({ api, userId, offeringId, asal, asalRef, kelas = '', awal = PEMAKAIAN_AWAL, onTutup, onSelesai }) => {
  // Pilihan guru; `null` selama belum diubah, sehingga isian mengikuti tautan yang berlaku begitu terbaca.
  const [ubahan, setNilai] = useState(null);
  const [sibuk, setSibuk] = useState(false);
  const [hasil, setHasil] = useState(null);
  const tp = usePilihanTp(api, userId, offeringId);
  const u = tp.error ? uraiGalatNilai(tp.error) : null;
  const tanpaLad = u && ['akses', 'hilang', 'belum_ada'].includes(u.jenis);
  const kelasMapelId = tp.data?.tersedia ? tp.data.kelas_mapel_id : null;
  const berlaku = useTautanBerlaku(api, userId, kelasMapelId, asal, asalRef);
  const terbaca = Boolean(kelasMapelId) && berlaku.isSuccess;
  const lama = terbaca ? berlaku.data.tautan : null;
  // `awal` bisa membawa TP kelas lain (kirim ke beberapa kelas): yang dipakai hanya TP kelas ini.
  const nilai = ubahan ?? (lama ? pemakaianDariTautan(lama, tp.data) : pemakaianUntukKelas(awal, tp.data));
  const butir = terbaca ? butirPemakaian(nilai, { asal, asalRef, lama }) : null;
  const berubah = pemakaianLengkap(nilai) && tautanBerubah(butir, lama);

  const kirim = async (konfirmasiTimpa = false) => {
    setSibuk(true);
    setHasil(null);
    // Dua permintaan berurutan: keduanya batal bila sesi berganti, dan jawabannya tidak dipakai di sesi lain.
    const masihSah = rekamSesi();
    const h = await tautkanPenilaian({
      api, offeringId, asal, asalRef, pemakaian: nilai, lama, konfirmasiTimpa, konfig: { sesiMasihSama: masihSah },
    });
    if (!masihSah()) return;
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
      buka onTutup={onTutup} judul="Pemakaian di LAD" keterangan={kelas} lebar={680}
      kaki={manual ? (
        <>
          <button type="button" className="btn-s" disabled={sibuk} onClick={onTutup}>Jangan tautkan</button>
          <button type="button" className="btn-p" disabled={sibuk} onClick={() => kirim(true)}>Timpa dan tautkan</button>
        </>
      ) : (
        <>
          <button type="button" className="btn-s" disabled={sibuk} onClick={onTutup}>Tutup</button>
          <button type="button" className="btn-p" disabled={sibuk || !berubah} onClick={() => kirim()}>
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
          {kelasMapelId && berlaku.isError ? (
            <div className="kx-er" role="alert">
              <div>{`Tautan yang berlaku belum bisa dibaca, jadi pemakaian tidak disimpan agar pilihan lama tidak tertimpa. ${uraiGalatNilai(berlaku.error).pesan}`}</div>
              <button type="button" className="bt" onClick={() => berlaku.refetch()}>Coba lagi</button>
            </div>
          ) : (
            <>
              {terbaca && <p className="pn-ket">{'Berlaku sekarang: '}<b>{teksTautan(lama, { lm: tp.data.lm ?? [] })}</b></p>}
              <PemakaianPenilaian
                pilihanTp={tp.data} memuat={tp.isLoading || Boolean(kelasMapelId && berlaku.isPending)} galat={tp.error}
                onUlang={() => tp.refetch()} nilai={nilai} onUbah={setNilai} mati={sibuk} tanpaNanti={Boolean(lama)} sembunyikanJudul
              />
              {lama && berubah && akibatGanti(butir, lama).map((teks) => <p key={teks} className="pn-ket pn-pesan">{teks}</p>)}
              {lama && <p className="pn-ket pn-pesan">Tautan dapat dilepas lewat menu kelas LAD.</p>}
            </>
          )}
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
