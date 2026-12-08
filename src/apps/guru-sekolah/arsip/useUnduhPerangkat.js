// Unduhan PDF dan Word perangkat ajar pada Arsip guru (28.11). Kontrak ini tanpa pembatas laju dan tanpa 429, jadi
// tidak memakai jeda atau pembatas rekap; satu unduhan berjalan untuk seluruh bagian supaya klik ganda tidak mengirim
// dua permintaan.
import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import axiosInstance from '../../../utils/axiosInstance';
import { penyimpanKunciHasilTidakPasti } from '../../../utils/hasilTidakPasti.js';
import { ambilBlobBerkas, ekstrakGalatUnduh, picuUnduhBlob } from '../../../utils/unduhBerkas.js';
import {
  FORMAT_PERANGKAT, jalurBerkasArsipPerangkat, kunciUnduhPerangkat, namaCadanganPerangkat, namaDariHeaderPerangkat,
  pesanGalatUnduhPerangkat, sasaranDokumen,
} from './arsipPerangkat.js';

const lepas = (aktifRef) => {
  const aktif = aktifRef.current;
  if (!aktif) return false;
  aktifRef.current = null;
  aktif.pengontrol.abort();
  return true;
};

export default function useUnduhPerangkat() {
  const [berjalan, setBerjalan] = useState(null);
  const [galat, setGalat] = useState(null);
  const queryClient = useQueryClient();
  // Penjaga sinkron: dua klik sebelum render berikutnya tetap hanya satu permintaan.
  const aktifRef = useRef(null);

  useEffect(() => () => { lepas(aktifRef); }, []);

  const unduh = async (dokumen, format) => {
    if (aktifRef.current) return;
    const info = FORMAT_PERANGKAT.find((f) => f.kunci === format);
    const jalur = jalurBerkasArsipPerangkat(dokumen.dokumen_id, dokumen.versi, format);
    if (!info || !jalur || !dokumen[format]) return;

    const kunci = kunciUnduhPerangkat(dokumen, format);
    const pengontrol = new AbortController();
    aktifRef.current = { kunci, pengontrol };
    setBerjalan(kunci);
    setGalat(null);
    const sesi = penyimpanKunciHasilTidakPasti.sesi();
    const sesiMasihSama = () => penyimpanKunciHasilTidakPasti.sesi() === sesi;
    // Dibatalkan (pindah halaman atau ganti tahun) atau ganti akun: jawabannya tidak dipakai sama sekali.
    const berlaku = () => !pengontrol.signal.aborted && sesiMasihSama();

    try {
      const hasil = await ambilBlobBerkas(
        { unduh: jalur, tipe: info.tipe, nama: namaCadanganPerangkat(dokumen, format) },
        {
          klien: { get: (url, cfg) => axiosInstance.get(url, { ...cfg, sesiMasihSama }) },
          signal: pengontrol.signal,
          namaDariHeader: namaDariHeaderPerangkat(format),
        },
      );
      if (berlaku()) picuUnduhBlob(hasil.blob, hasil.nama);
    } catch (error) {
      const rincian = await ekstrakGalatUnduh(error);
      if (berlaku()) {
        setGalat({
          asal: dokumen.dokumen_id,
          sesi,
          pesan: `${info.label} ${sasaranDokumen(dokumen)}: ${pesanGalatUnduhPerangkat(rincian)}`,
        });
        // Akses dicabut di tengah sesi: persona disegarkan seperti daftar Arsip.
        if (rincian.status === 403) queryClient.invalidateQueries({ queryKey: ['konteks'] });
      }
    } finally {
      if (aktifRef.current?.pengontrol === pengontrol) {
        aktifRef.current = null;
        setBerjalan(null);
      }
    }
  };

  return {
    berjalan,
    // Pesan milik sesi masuk sebelumnya tidak ditampilkan lagi.
    galat: galat?.sesi === penyimpanKunciHasilTidakPasti.sesi() ? galat : null,
    tutupGalat: () => setGalat(null),
    /** Membatalkan unduhan yang berjalan dan membuang pesannya (ganti tahun). */
    batalkan: () => {
      if (lepas(aktifRef)) setBerjalan(null);
      setGalat(null);
    },
    unduh,
  };
}
