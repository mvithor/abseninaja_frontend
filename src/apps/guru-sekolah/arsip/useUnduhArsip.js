// Unduhan PDF Arsip. Dipakai bersama bagian Arsip mana pun di bawah /api/v1/guru/arsip.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import axiosInstance from '../../../utils/axiosInstance';
import { penyimpanKunciHasilTidakPasti } from '../../../utils/hasilTidakPasti.js';
import { ambilBlobBerkas, ekstrakGalatUnduh, picuUnduhBlob } from '../../../utils/unduhBerkas.js';
import { galatUnduhArsip, namaDariDisposition } from './arsipRekap.js';
import { pembatasUnduhArsip } from './pembatasUnduhArsip.js';

// Membatalkan unduhan milik halaman ini: koneksi putus melepas tempat di server, jadi giliran ikut dilepas.
const batalkanAktif = (aktifRef) => {
  const aktif = aktifRef.current;
  if (!aktif) return;
  aktifRef.current = null;
  aktif.pengontrol.abort();
  pembatasUnduhArsip.selesai(aktif.tiket);
};

export default function useUnduhArsip() {
  const berjalan = useSyncExternalStore(pembatasUnduhArsip.langgan, pembatasUnduhArsip.berjalan);
  const jedaSampai = useSyncExternalStore(pembatasUnduhArsip.langgan, pembatasUnduhArsip.jedaSampai);
  const [galat, setGalat] = useState(null);
  const [, setDetak] = useState(0);
  const queryClient = useQueryClient();
  const aktifRef = useRef(null);

  useEffect(() => () => batalkanAktif(aktifRef), []);

  useEffect(() => {
    if (!jedaSampai) return undefined;
    // Jeda bisa habis di antara render dan efek: render ulang sekali supaya kunci tampilan ikut lepas.
    if (jedaSampai <= Date.now()) {
      setDetak((n) => n + 1);
      return undefined;
    }
    const pewaktu = setInterval(() => {
      setDetak((n) => n + 1);
      if (Date.now() >= jedaSampai) clearInterval(pewaktu);
    }, 1000);
    return () => clearInterval(pewaktu);
  }, [jedaSampai]);

  const sisaJeda = Math.max(0, Math.ceil((jedaSampai - Date.now()) / 1000));

  const unduh = async ({ kunci, asal, judul, jalur, namaCadangan, saranHilang }) => {
    const tiket = pembatasUnduhArsip.mulai(kunci);
    if (!tiket) return;
    setGalat(null);

    const pengontrol = new AbortController();
    aktifRef.current = { pengontrol, tiket };
    const sesi = penyimpanKunciHasilTidakPasti.sesi();
    const sesiMasihSama = () => penyimpanKunciHasilTidakPasti.sesi() === sesi;
    // Dibatalkan (pindah halaman atau ganti tahun) atau ganti akun: jawabannya tidak dipakai sama sekali.
    const berlaku = () => !pengontrol.signal.aborted && sesiMasihSama();

    try {
      const hasil = await ambilBlobBerkas(
        { unduh: jalur, tipe: 'application/pdf', nama: namaCadangan },
        {
          klien: { get: (url, cfg) => axiosInstance.get(url, { ...cfg, sesiMasihSama }) },
          signal: pengontrol.signal,
          namaDariHeader: namaDariDisposition,
        },
      );
      if (berlaku()) picuUnduhBlob(hasil.blob, hasil.nama);
    } catch (error) {
      const info = await ekstrakGalatUnduh(error);
      const { pesan, jedaDetik } = galatUnduhArsip(info, error?.response?.headers, saranHilang);
      if (jedaDetik) pembatasUnduhArsip.tunda(tiket, jedaDetik);
      if (berlaku()) setGalat({ asal, sesi, pesan: `${judul}: ${pesan}` });
      // Akses dicabut di tengah sesi (lihat RekapArsip).
      if (berlaku() && info.status === 403) queryClient.invalidateQueries({ queryKey: ['konteks'] });
    } finally {
      pembatasUnduhArsip.selesai(tiket);
    }
  };

  return {
    berjalan,
    dikunci: Boolean(berjalan) || sisaJeda > 0,
    sisaJeda,
    // Pesan milik sesi masuk sebelumnya tidak ditampilkan lagi.
    galat: galat?.sesi === penyimpanKunciHasilTidakPasti.sesi() ? galat : null,
    tutupGalat: () => setGalat(null),
    batalkan: () => batalkanAktif(aktifRef),
    unduh,
  };
}
