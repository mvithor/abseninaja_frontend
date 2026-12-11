// Unduhan PDF dan Word perangkat ajar pada Arsip guru (28.11). Kontrak ini tanpa pembatas laju dan tanpa 429, jadi
// tidak memakai jeda atau pembatas rekap; satu unduhan berjalan untuk seluruh bagian supaya klik ganda tidak mengirim
// dua permintaan. Unduhan terikat pada akun dan sesi masuk pembuatnya: ganti akun membatalkannya dan melepas kuncinya.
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

// Unduhan (atau keadaan tampilannya) milik akun dan sesi masuk yang sedang berlaku.
const milikKini = (isi, pemilik) => Boolean(isi)
  && isi.sesi === penyimpanKunciHasilTidakPasti.sesi() && isi.pemilik === pemilik;

/** @param pemilik `userId` akun yang sedang masuk. */
export default function useUnduhPerangkat(pemilik) {
  // `{ kunci, sesi, pemilik }` unduhan yang sedang berjalan; hanya dianggap berjalan bila milik akun dan sesi kini.
  const [berjalan, setBerjalan] = useState(null);
  const [galat, setGalat] = useState(null);
  const queryClient = useQueryClient();
  // Penjaga sinkron: dua klik sebelum render berikutnya tetap hanya satu permintaan.
  const aktifRef = useRef(null);

  useEffect(() => () => { lepas(aktifRef); }, []);

  // Ganti akun (sesi masuk baru atau `userId` lain) selagi halaman terpasang: unduhan akun lama dibatalkan dan
  // kuncinya dilepas seketika, supaya tombol akun baru tidak menunggu unduhan lama selesai.
  useEffect(() => {
    const periksa = () => {
      if (!aktifRef.current || milikKini(aktifRef.current, pemilik)) return;
      lepas(aktifRef);
      setBerjalan(null);
    };
    periksa();
    return penyimpanKunciHasilTidakPasti.langgan(periksa);
  }, [pemilik]);

  const unduh = async (dokumen, format) => {
    if (milikKini(aktifRef.current, pemilik)) return;
    // Sisa akun lama yang belum sempat dilepas pendengar: dibatalkan dulu.
    lepas(aktifRef);
    const info = FORMAT_PERANGKAT.find((f) => f.kunci === format);
    const jalur = jalurBerkasArsipPerangkat(dokumen.dokumen_id, dokumen.versi, format);
    if (!info || !jalur || !dokumen[format]) return;

    const kunci = kunciUnduhPerangkat(dokumen, format);
    const pengontrol = new AbortController();
    const sesi = penyimpanKunciHasilTidakPasti.sesi();
    aktifRef.current = { kunci, pengontrol, sesi, pemilik };
    setBerjalan({ kunci, sesi, pemilik });
    setGalat(null);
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
    berjalan: milikKini(berjalan, pemilik) ? berjalan.kunci : null,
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
