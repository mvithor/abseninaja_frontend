// Membuat dan mengunduh satu PDF presensi (bulan atau semester) di peramban, satu unduhan pada satu waktu.
import { useRef, useState } from 'react';
import { susunPdf } from './unduhPresensi';
import { rekamSesi } from 'src/utils/cacheSesi';
import { galatBuatPdf, galatMuatPdf, muatPustakaPdf } from 'src/utils/pustakaPdf';
import { picuUnduhBlob } from 'src/utils/unduhBerkas';
import { MEREK } from 'src/theme/admin/token';

const useUnduhPdfPresensi = () => {
  const sibuk = useRef(false);
  const [memuat, setMemuat] = useState(false);
  const [galat, setGalat] = useState(null);
  const [hasil, setHasil] = useState('');

  /** @returns {Promise<boolean>} true bila berkasnya sudah diserahkan ke peramban */
  const unduh = async (susunIsi, nama) => {
    if (sibuk.current) return false;
    // Sesi dicatat saat tombol ditekan: keluar atau ganti akun selagi pustaka dimuat tidak menghasilkan berkas.
    const sesiMasihSah = rekamSesi();
    sibuk.current = true;
    setGalat(null);
    setHasil('');
    try {
      const isi = susunIsi();
      setMemuat(true);
      let pustaka;
      try {
        pustaka = await muatPustakaPdf();
      } catch (e) {
        if (sesiMasihSah()) setGalat(galatMuatPdf(e));
        return false;
      }
      if (!sesiMasihSah()) return false;
      const blob = susunPdf(pustaka.jsPDF, pustaka.autoTable, isi, MEREK[600]).output('blob');
      if (!sesiMasihSah()) return false;
      picuUnduhBlob(blob, nama);
      setHasil(`Berkas ${nama} diunduh.`);
      return true;
    } catch (e) {
      console.error(e);
      if (sesiMasihSah()) setGalat(galatBuatPdf());
      return false;
    } finally {
      sibuk.current = false;
      setMemuat(false);
    }
  };

  return { memuat, galat, hasil, unduh };
};

export default useUnduhPdfPresensi;
