// Keputusan izin dari antrean dasbor: PUT langsung (tidak pernah ditunda di web), "Urungkan" hanya lewat rute C1.
import { useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import useKeputusanIzin, { analisisGalatKeputusan } from 'src/hooks/useKeputusanIzin';
import { JENIS_IZIN, bacaUrungkan, jalurIzin, pesanGalatUrungkan } from '../sumber/izin.js';
import { KUNCI_ANGKA } from '../kueri.js';
import { useToast } from '../umum/konteksToast.js';

/** Lama animasi baris menutup sebelum daftar dimuat ulang. */
export const TUTUP_BARIS_MS = 220;

/**
 * `menunggu`: kunci butir yang masih Menunggu menurut server, atau null selama salah satu daftar belum termuat.
 */
export default function useKeputusanAntrean(menunggu) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const keputusan = useKeputusanIzin();
  const { lepasSelain } = keputusan;

  // Baris yang sudah diputuskan baru dibuka lagi bila daftar termuat dan baris itu tidak lagi Menunggu.
  useEffect(() => {
    if (menunggu !== null) lepasSelain(new Set(menunggu.split('|')));
  }, [menunggu, lepasSelain]);

  const muatUlang = (jenis) => {
    queryClient.invalidateQueries({ queryKey: [JENIS_IZIN[jenis].kunci], exact: true });
    for (const queryKey of KUNCI_ANGKA) queryClient.invalidateQueries({ queryKey });
  };

  const urung = useMutation({
    mutationFn: ({ butir, token }) => axiosInstance.post(`${jalurIzin(butir.jenis, butir.id)}/urungkan`, { token }),
    networkMode: 'always',
    retry: false,
    onSuccess: (_jawaban, { butir }) => {
      // Buka kunci baris itu saja: ia kembali Menunggu.
      lepasSelain(new Set((menunggu ?? '').split('|').filter((k) => k !== butir.kunci)));
      toast({ judul: 'Keputusan diurungkan', teks: `Izin ${butir.nama} kembali menunggu keputusan.` });
      muatUlang(butir.jenis);
    },
    onError: (galat, { butir }) => {
      toast({ jenis: 'galat', judul: 'Tidak bisa diurungkan', teks: pesanGalatUrungkan(galat) });
      muatUlang(butir.jenis);
    },
  });

  const putusan = useMutation({
    mutationFn: ({ butir, status, catatan }) => axiosInstance.put(jalurIzin(butir.jenis, butir.id), { status, catatan_admin: catatan }),
    // Luring langsung gagal, bukan dijeda lalu terkirim sendiri saat daring.
    networkMode: 'always',
    retry: false,
    onSuccess: (jawaban, { butir, status }) => {
      keputusan.berhasil(butir.kunci);
      const disetujui = status === 'Disetujui';
      const urungkan = disetujui ? bacaUrungkan(jawaban?.data) : null;
      toast({
        judul: disetujui ? 'Izin disetujui' : 'Izin ditolak',
        teks: disetujui ? `${butir.nama} tercatat pada absensi sesuai jenis izinnya.` : `Pengajuan ${butir.nama} ditolak.`,
        aksi: urungkan && { label: 'Urungkan', jalankan: () => urung.mutate({ butir, token: urungkan.token }) },
      });
      setTimeout(() => muatUlang(butir.jenis), TUTUP_BARIS_MS);
    },
    onError: (galat, { butir }) => {
      const hasil = analisisGalatKeputusan(galat);
      if (hasil.jenis === 'belum_pasti' || galat?.response?.status === 409) muatUlang(butir.jenis);
      keputusan.catat(hasil);
    },
    onSettled: keputusan.selesai,
  });

  /** `selesai` dipanggil bila server menerima keputusan (menutup dialog tolak). */
  const putuskan = (butir, status, catatan = '', selesai) => {
    if (keputusan.mulai(butir.kunci)) putusan.mutate({ butir, status, catatan }, { onSuccess: selesai });
  };

  return {
    putuskan,
    pesan: keputusan.pesan,
    tutupPesan: keputusan.tutup,
    sibuk: putusan.isPending,
    nonaktif: putusan.isPending || keputusan.dijeda,
    tersimpan: keputusan.tersimpan,
  };
}
