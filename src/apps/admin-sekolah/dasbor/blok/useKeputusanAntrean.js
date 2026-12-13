// Keputusan izin dari antrean dasbor. PUT langsung (tidak pernah ditunda di web) lewat `kirimKeputusan`; "Urungkan"
// hanya lewat rute C1, dan tokennya hanya hidup di memori halaman ini (tidak masuk cache kueri atau mutasi).
import { useEffect, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import useKeputusanIzin, { analisisGalatKeputusan } from 'src/hooks/useKeputusanIzin';
import { ambilGenerasiSesi, jagaMutasiSesi, sesiMasihSama } from 'src/utils/cacheSesi';
import { JENDELA_URUNGKAN_MS, JENIS_IZIN, jalurIzin, kirimKeputusan, pesanGalatUrungkan, teksDisetujui } from '../sumber/izin.js';
import { KUNCI_ANGKA } from '../kueri.js';
import { useToast } from '../umum/konteksToast.js';

/** Lama animasi baris menutup sebelum daftar diperbarui. */
export const TUTUP_BARIS_MS = 220;
const KUNCI_MUTASI = ['keputusan-izin'];

/**
 * `menunggu`: kunci butir yang masih Menunggu menurut server, atau null selama salah satu daftar belum termuat.
 */
export default function useKeputusanAntrean(menunggu) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const keputusan = useKeputusanIzin();
  const { lepasSelain } = keputusan;
  const menungguRef = useRef(menunggu);
  menungguRef.current = menunggu;
  const tokenRef = useRef(new Map());
  const pengaturRef = useRef(new Map());
  const mengurungkanRef = useRef(false);

  // Baris yang sudah diputuskan baru dibuka lagi bila daftar termuat dan baris itu tidak lagi Menunggu.
  useEffect(() => {
    if (menunggu !== null) lepasSelain(new Set(menunggu.split('|')));
  }, [menunggu, lepasSelain]);

  const muatUlang = (jenis) => {
    queryClient.invalidateQueries({ queryKey: [JENIS_IZIN[jenis].kunci], exact: true });
    for (const queryKey of KUNCI_ANGKA) queryClient.invalidateQueries({ queryKey });
  };
  // Daftar (dan angka sidebar) diperbarui dari jawaban yang sah, jadi tetap benar walau muat ulang berikutnya gagal.
  const tandai = (butir, status) => {
    queryClient.setQueryData([JENIS_IZIN[butir.jenis].kunci], (lama) => (Array.isArray(lama)
      ? lama.map((izin) => (String(izin.id) === String(butir.id) ? { ...izin, status } : izin))
      : lama));
  };
  const sesudahAnimasi = (butir, status) => {
    const generasi = ambilGenerasiSesi();
    pengaturRef.current.set(butir.kunci, setTimeout(() => {
      // Sesi berganti: cache sudah milik akun lain.
      if (!sesiMasihSama(generasi)) return;
      if (status) tandai(butir, status);
      muatUlang(butir.jenis);
    }, TUTUP_BARIS_MS));
  };

  const urungkan = async (butir, token, batas) => {
    if (mengurungkanRef.current) return;
    mengurungkanRef.current = true;
    const generasi = ambilGenerasiSesi();
    try {
      await axiosInstance.post(`${jalurIzin(butir.jenis, butir.id)}/urungkan`, { token });
      if (!sesiMasihSama(generasi)) return;
      clearTimeout(pengaturRef.current.get(butir.kunci));
      // Buka kunci baris itu saja: ia kembali Menunggu.
      lepasSelain(new Set((menungguRef.current ?? '').split('|').filter((k) => k !== butir.kunci)));
      tandai(butir, 'Menunggu');
      toast({ judul: 'Keputusan diurungkan', teks: `Izin ${butir.nama} kembali menunggu keputusan.` });
      muatUlang(butir.jenis);
    } catch (galat) {
      if (!sesiMasihSama(generasi)) return;
      // 429 selama jendela server masih terbuka: tombolnya ditawarkan lagi.
      const masihBisa = galat?.response?.status === 429 && Date.now() < batas;
      toast({
        jenis: 'galat',
        judul: masihBisa ? 'Belum bisa diurungkan' : 'Tidak bisa diurungkan',
        teks: pesanGalatUrungkan(galat),
        aksi: masihBisa ? { label: 'Urungkan', sampai: batas, jalankan: () => urungkan(butir, token, batas) } : null,
      });
      if (!masihBisa) muatUlang(butir.jenis);
    } finally {
      mengurungkanRef.current = false;
    }
  };

  const putusan = useMutation(jagaMutasiSesi({
    mutationKey: KUNCI_MUTASI,
    mutationFn: async ({ butir, status, catatan }) => {
      const { data, urungkan: c1 } = await kirimKeputusan(axiosInstance, butir, status, catatan);
      if (c1) tokenRef.current.set(butir.kunci, c1.token);
      return data;
    },
    onSuccess: (data, { butir, status }) => {
      keputusan.berhasil(butir.kunci);
      const disetujui = status === 'Disetujui';
      const token = tokenRef.current.get(butir.kunci);
      tokenRef.current.delete(butir.kunci);
      const batas = Date.now() + JENDELA_URUNGKAN_MS;
      toast({
        judul: disetujui ? 'Izin disetujui' : 'Izin ditolak',
        teks: disetujui ? teksDisetujui(butir, data) : `Pengajuan ${butir.nama} ditolak.`,
        aksi: token ? { label: 'Urungkan', sampai: batas, jalankan: () => urungkan(butir, token, batas) } : null,
      });
      sesudahAnimasi(butir, data.status);
    },
    onError: (galat, { butir }) => {
      if (galat.sudahDiputuskan) {
        keputusan.berhasil(butir.kunci);
        toast({ jenis: 'galat', judul: 'Izin sudah diputuskan', teks: `${butir.nama}. ${galat.pesanAntrean}` });
        sesudahAnimasi(butir, galat.statusSekarang);
        return;
      }
      if (galat.pesanAntrean) {
        keputusan.catat({ jenis: 'ditolak', teks: galat.pesanAntrean });
        if (galat.usang) muatUlang(butir.jenis);
        return;
      }
      const hasil = analisisGalatKeputusan(galat);
      if (hasil.jenis === 'belum_pasti' || galat?.response?.status === 409) muatUlang(butir.jenis);
      keputusan.catat(hasil);
    },
    onSettled: keputusan.selesai,
  }));

  /** Keputusan yang masih terkirim dari pemasangan halaman sebelumnya (keluar lalu masuk lagi). */
  const masihDikirim = (kunci) => queryClient.isMutating({
    mutationKey: KUNCI_MUTASI, predicate: (mutasi) => mutasi.state.variables?.butir?.kunci === kunci,
  }) > 0;

  /** `selesai` dipanggil bila dialog pemanggil sudah usang: diterima server, atau izinnya sudah diputuskan. */
  const putuskan = (butir, status, catatan = '', selesai) => {
    if (masihDikirim(butir.kunci)) {
      toast({ jenis: 'galat', judul: 'Keputusan masih dikirim', teks: `Tunggu jawaban untuk izin ${butir.nama}.` });
      return;
    }
    if (!keputusan.mulai(butir.kunci)) return;
    putusan.mutate({ butir, status, catatan }, {
      onSuccess: selesai,
      onError: (galat) => { if (galat.sudahDiputuskan) selesai?.(); },
    });
  };

  return {
    putuskan,
    pesan: keputusan.pesan,
    tutupPesan: keputusan.tutup,
    sibuk: putusan.isPending,
    jeda: keputusan.dijeda,
    nonaktif: putusan.isPending || keputusan.dijeda,
    tersimpan: keputusan.tersimpan,
  };
}
