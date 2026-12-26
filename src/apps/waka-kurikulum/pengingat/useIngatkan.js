// Mengirim pengingat dari halaman Waka. `diingatkan_pada` di server baru terisi beberapa saat sesudah kiriman, jadi
// tombol yang baru ditekan ditandai di sini. Tanda berlaku per semester selama halaman terpasang.
import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { pesanGalat } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import axiosInstance from 'src/utils/axiosInstance';
import { useToast } from 'src/apps/admin-sekolah/dasbor/umum/konteksToast';
import {
  badanPengingat, guruTertandai, kirimPengingat, pemberitahuanPengingat,
} from './pengingat.js';

const KUNCI_TERDAMPAK = [
  'waka-perangkat-guru-list', 'waka-perangkat-guru-detail', 'waka-deadline-list', 'waka-perangkat-ringkasan',
];

export const useIngatkan = (semesterId) => {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [ditandai, setDitandai] = useState(() => new Set());
  const [sedang, setSedang] = useState('');
  // Penjaga sinkron: klik ganda sebelum render berikutnya tetap satu kiriman.
  const sedangRef = useRef(false);

  const sudah = (tanda) => ditandai.has(`${semesterId}:${tanda}`);
  const sudahGuru = (guruId) => sudah(`g${guruId}`);

  /** `tanda` = nama tombol massal (mis. 'semua' atau 'jenis:cp'); kosong untuk satu guru (`guruId`). */
  const kirim = async ({ tanda, guruId, jenis, nama }) => {
    if (sedangRef.current) return;
    sedangRef.current = true;
    const kunci = guruId ? `g${guruId}` : tanda;
    setSedang(kunci);
    try {
      const hasil = await kirimPengingat(axiosInstance, badanPengingat({ semesterId, guruId, jenis }));
      const baru = guruTertandai(hasil).map((id) => `g${id}`);
      // Kiriman massal selesai berarti tidak ada lagi yang perlu diingatkan lewat tombol itu.
      if (!guruId) baru.push(tanda);
      setDitandai((lama) => new Set([...lama, ...baru.map((k) => `${semesterId}:${k}`)]));
      toast(pemberitahuanPengingat(hasil, { guruId, nama }));
      KUNCI_TERDAMPAK.forEach((k) => queryClient?.invalidateQueries({ queryKey: [k] }));
    } catch (err) {
      toast({ judul: 'Pengingat belum terkirim', teks: pesanGalat(err, 'Periksa koneksi lalu coba lagi.'), jenis: 'galat' });
    } finally {
      sedangRef.current = false;
      setSedang('');
    }
  };

  return { sudah, sudahGuru, sedang, kirim };
};
