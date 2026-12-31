// Unduhan ZIP perangkat ajar. Memakai pembatas yang SAMA dengan unduhan rekap (satu berjalan per akun dan jeda
// Retry-After), seperti pembatas server. Kontrol ZIP disembunyikan begitu server menjawab rutenya belum ada.
import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import axiosInstance from '../../../utils/axiosInstance';
import { penyimpanKunciHasilTidakPasti } from '../../../utils/hasilTidakPasti.js';
import { ambilBlobBerkas, ekstrakGalatUnduh, picuUnduhBlob } from '../../../utils/unduhBerkas.js';
import {
  BATAS_DOKUMEN_ZIP, BATAS_WAKTU_ZIP_MS, NAMA_ZIP, namaDariHeaderZip, pesanGalatZip, URL_ZIP,
} from './arsipZip.js';
import { pembatasUnduhArsip } from './pembatasUnduhArsip.js';

const batalkanAktif = (aktifRef) => {
  const aktif = aktifRef.current;
  if (!aktif) return;
  aktifRef.current = null;
  aktif.pengontrol.abort();
  pembatasUnduhArsip.selesai(aktif.tiket);
};

export default function useUnduhZip() {
  const [galat, setGalat] = useState(null);
  const [belumAda, setBelumAda] = useState(false);
  const queryClient = useQueryClient();
  const aktifRef = useRef(null);

  useEffect(() => () => batalkanAktif(aktifRef), []);

  const catat = (pesan) => setGalat({ pesan, sesi: penyimpanKunciHasilTidakPasti.sesi() });

  /** @returns {Promise<boolean>} `true` bila berkas ZIP tersimpan. */
  const unduh = async ({ kunci, dokumenId }) => {
    if (dokumenId.length === 0) return false;
    if (dokumenId.length > BATAS_DOKUMEN_ZIP) {
      catat(`Paling banyak ${BATAS_DOKUMEN_ZIP} dokumen sekali unduh. Kurangi pilihan lalu coba lagi.`);
      return false;
    }
    const tiket = pembatasUnduhArsip.mulai(kunci);
    if (!tiket) return false;
    setGalat(null);

    const pengontrol = new AbortController();
    aktifRef.current = { pengontrol, tiket };
    const sesi = penyimpanKunciHasilTidakPasti.sesi();
    const sesiMasihSama = () => penyimpanKunciHasilTidakPasti.sesi() === sesi;
    const berlaku = () => !pengontrol.signal.aborted && sesiMasihSama();
    const badan = { dokumen_id: dokumenId, berkas: 'semua' };

    try {
      const hasil = await ambilBlobBerkas(
        { unduh: URL_ZIP, tipe: 'application/zip', nama: NAMA_ZIP },
        {
          // Rutenya POST; pembantu blob hanya mengenal `get`, jadi klien ini meneruskannya sebagai POST.
          klien: { get: (url, cfg) => axiosInstance.post(url, badan, { ...cfg, sesiMasihSama }) },
          signal: pengontrol.signal,
          timeout: BATAS_WAKTU_ZIP_MS,
          namaDariHeader: namaDariHeaderZip,
        },
      );
      if (!berlaku()) return false;
      picuUnduhBlob(hasil.blob, hasil.nama);
      return true;
    } catch (error) {
      const info = await ekstrakGalatUnduh(error);
      const rincian = pesanGalatZip(info, error?.response?.headers);
      if (rincian.jedaDetik) pembatasUnduhArsip.tunda(tiket, rincian.jedaDetik);
      if (!berlaku()) return false;
      if (rincian.belumAda) setBelumAda(true);
      catat(rincian.pesan);
      if (info.status === 403) queryClient.invalidateQueries({ queryKey: ['konteks'] });
      return false;
    } finally {
      pembatasUnduhArsip.selesai(tiket);
    }
  };

  return {
    tersedia: !belumAda,
    galat: galat?.sesi === penyimpanKunciHasilTidakPasti.sesi() ? galat : null,
    tutupGalat: () => setGalat(null),
    batalkan: () => { batalkanAktif(aktifRef); setGalat(null); },
    unduh,
  };
}
