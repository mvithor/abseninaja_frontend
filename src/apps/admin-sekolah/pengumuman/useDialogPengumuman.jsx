// Dialog buat dan rincian beserta kunci percobaan dan toast-nya, dipakai kartu dasbor dan halaman Pengumuman.
// Pemakai menaruh `dialog` di pohonnya dan harus berada di dalam PenyediaToast.
import { useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useSchoolTimezone } from '../../../hooks/useSchoolTimezone.js';
import { ambilGenerasiSesi } from '../../../utils/cacheSesi.js';
import { buatPenyimpanKunciKirim, formatWaktu, judulTerbuat } from './aturan.js';
import { simpananKunci } from './simpananKunci.js';
import DialogBuatPengumuman from './DialogBuatPengumuman.jsx';
import DialogRincianPengumuman from './DialogRincianPengumuman.jsx';
import { useToast } from '../dasbor/umum/konteksToast.js';

// Hidup selama sesi masuk (bukan selama komponen terpasang) dan bertahan melewati muat ulang: sesudah hasil belum pasti,
// mengirim isian yang sama tetap memakai Idempotency-Key yang sama, dari kartu maupun dari halaman.
let kunciSesi = null;
const penyimpanSesi = (userId, sekolahId) => {
  const pemilik = `${ambilGenerasiSesi()}:${userId}:${sekolahId}`;
  if (kunciSesi?.pemilik !== pemilik) {
    kunciSesi = { pemilik, simpan: buatPenyimpanKunciKirim(undefined, simpananKunci(userId, sekolahId)) };
  }
  return kunciSesi.simpan;
};

/** `sesudahTerbuat`: dipanggil setelah server menerima pengumuman baru; `true` bila layar pindah ke daftar lain. */
export default function useDialogPengumuman({ sesudahTerbuat } = {}) {
  const zona = useSchoolTimezone();
  const userId = useSelector((state) => state.user?.userId);
  const sekolahId = useSelector((state) => state.user?.sekolahId);
  const penyimpanKunci = penyimpanSesi(userId, sekolahId);
  // Awal penyegaran berkala untuk baris "mengirim"; dimulai lagi setiap kiriman baru.
  const mengirimSejak = useRef(null);
  const [buat, setBuat] = useState({ buka: false, urut: 0 });
  const [rincian, setRincian] = useState({ buka: false, id: null, cakupan: '', urut: 0 });
  const toast = useToast();

  const berhasilKirim = (badan, data) => {
    setBuat((lama) => ({ ...lama, buka: false }));
    mengirimSejak.current = null;
    const judul = judulTerbuat(data?.status, Boolean(badan.jadwal_kirim_at));
    toast({
      judul,
      teks: judul === 'Pengumuman dijadwalkan' && badan.jadwal_kirim_at
        ? `${badan.judul}. Dikirim ${formatWaktu(badan.jadwal_kirim_at, zona)}.` : badan.judul,
    });
    return sesudahTerbuat?.() === true;
  };

  const dialog = (
    <>
      {buat.urut > 0 && (
        <DialogBuatPengumuman
          key={`buat-${buat.urut}`}
          open={buat.buka}
          onClose={() => setBuat((lama) => ({ ...lama, buka: false }))}
          penyimpanKunci={penyimpanKunci}
          onBerhasil={berhasilKirim}
        />
      )}
      {rincian.urut > 0 && (
        <DialogRincianPengumuman
          key={`rinci-${rincian.urut}`}
          id={rincian.id}
          cakupanAwal={rincian.cakupan}
          open={rincian.buka}
          onClose={() => setRincian((lama) => ({ ...lama, buka: false }))}
        />
      )}
    </>
  );

  return {
    mengirimSejak,
    bukaBuat: () => setBuat((lama) => ({ buka: true, urut: lama.urut + 1 })),
    bukaRincian: ({ id, cakupan }) => setRincian((lama) => ({ buka: true, id, cakupan, urut: lama.urut + 1 })),
    dialog,
  };
}
