// Keputusan izin dari antrean dasbor. PUT langsung (tidak pernah ditunda di web) lewat `kirimKeputusan`; "Urungkan"
// hanya lewat rute C1, dan tokennya hanya hidup di memori halaman ini (tidak masuk cache kueri atau mutasi).
import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import useKeputusanIzin, { analisisGalatKeputusan } from 'src/hooks/useKeputusanIzin';
import { ambilGenerasiSesi, jagaMutasiSesi, sesiMasihSama } from 'src/utils/cacheSesi';
import { bacaRetryAfterDetik, JEDA_ULANG_BAWAAN_DETIK } from 'src/utils/galatUnggah';
import {
  JENIS_IZIN, jalurIzin, kirimKeputusan, pesanGalatUrungkan, teksDisetujui, terapkanKeputusan,
} from '../sumber/izin.js';
import { adalahBelumPasti, kunciBelumPasti, lepasYangTerbaca } from '../sumber/belumPasti.js';
import { muatUlangAngkaDasbor } from '../../kunciAngkaDasbor.js';
import { useToast } from '../umum/konteksToast.js';

/** Lama animasi baris menutup. */
export const TUTUP_BARIS_MS = 220;
const KUNCI_MUTASI = ['keputusan-izin'];

/**
 * `menunggu`: kunci butir yang masih Menunggu menurut server, atau null selama salah satu daftar belum termuat.
 * `diperbarui`: waktu data tiap daftar terakhir diterima dari server.
 */
export default function useKeputusanAntrean(menunggu, diperbarui = {}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const keputusan = useKeputusanIzin();
  const { lepasSelain } = keputusan;
  const menungguRef = useRef(menunggu);
  menungguRef.current = menunggu;
  const tokenRef = useRef(new Map());
  const mengurungkanRef = useRef(new Set());
  // Kunci baris yang sedang menutup: statusnya sudah bukan Menunggu, tetapi masih digambar selama animasinya.
  const [menutup, setMenutup] = useState([]);
  const [, setVersiPasti] = useState(0);

  // Baris yang sudah diputuskan baru dibuka lagi bila daftar termuat, baris itu tidak lagi Menunggu, dan sudah selesai
  // menutup (selama animasi, klik kedua tetap tertahan).
  useEffect(() => {
    if (menunggu !== null) lepasSelain(new Set([...menunggu.split('|'), ...menutup]));
  }, [menunggu, menutup, lepasSelain]);

  const { murid: muridPada, pegawai: pegawaiPada } = diperbarui;
  useEffect(() => {
    if (lepasYangTerbaca({ murid: muridPada, pegawai: pegawaiPada })) setVersiPasti((v) => v + 1);
  }, [muridPada, pegawaiPada]);

  const kunciDaftar = (jenis) => [JENIS_IZIN[jenis].kunci];
  const muatUlang = ({ jenis, id }) => {
    queryClient.invalidateQueries({ queryKey: kunciDaftar(jenis), exact: true });
    queryClient.invalidateQueries({ queryKey: [JENIS_IZIN[jenis].kunci, id] });
    muatUlangAngkaDasbor(queryClient);
  };
  /**
   * Daftar (dan angka sidebar) diperbarui dari jawaban yang sah, lalu dimuat ulang. GET yang masih berjalan dibatalkan
   * dulu (bisa membawa keadaan lama). `sejak`: bila diisi, tidak menulis jika daftar sudah diterima sesudahnya.
   */
  const tulisDaftar = async (butir, isi, statusLama, generasi, sejak) => {
    const queryKey = kunciDaftar(butir.jenis);
    await queryClient.cancelQueries({ queryKey, exact: true });
    if (!sesiMasihSama(generasi)) return;
    const diterima = queryClient.getQueryState(queryKey)?.dataUpdatedAt;
    if (sejak === undefined || !(diterima > sejak)) {
      // `updatedAt` dipertahankan: hanya jawaban GET yang boleh tampak sebagai data yang lebih baru.
      queryClient.setQueryData(queryKey, (lama) => terapkanKeputusan(lama, butir.id, isi, statusLama), { updatedAt: diterima });
    }
    muatUlang(butir);
  };
  const bukaBaris = (kunci) => setMenutup((lama) => lama.filter((k) => k !== kunci));
  const tutupBaris = ({ kunci }) => {
    setMenutup((lama) => [...lama, kunci]);
    setTimeout(() => bukaBaris(kunci), TUTUP_BARIS_MS);
  };
  const tahanSampaiPasti = async (butir) => {
    kunciBelumPasti(butir.kunci, butir.jenis);
    setVersiPasti((v) => v + 1);
    await queryClient.cancelQueries({ queryKey: kunciDaftar(butir.jenis), exact: true });
    muatUlang(butir);
  };

  // Token dan tombol "Urungkan" milik sesi yang memutuskan (`generasi`); toast dapat bertahan melewati pergantian akun.
  const urungkan = async (butir, token, batas, generasi) => {
    if (!sesiMasihSama(generasi) || mengurungkanRef.current.has(butir.kunci)) return;
    if (Date.now() >= batas) {
      toast({ jenis: 'galat', judul: 'Tidak bisa diurungkan', teks: 'Waktu untuk mengurungkan sudah habis.' });
      muatUlang(butir);
      return;
    }
    mengurungkanRef.current.add(butir.kunci);
    const dikirim = Date.now();
    try {
      const jawaban = await axiosInstance.post(
        `${jalurIzin(butir.jenis, butir.id)}/urungkan`, { token }, { sesiMasihSama: () => sesiMasihSama(generasi) },
      );
      if (!sesiMasihSama(generasi)) return;
      const data = jawaban?.data?.data;
      if (String(data?.id) !== String(butir.id) || data.status !== 'Menunggu') throw new Error('Jawaban urungkan tidak dikenali.');
      bukaBaris(butir.kunci);
      // Buka kunci baris itu saja: ia kembali Menunggu.
      lepasSelain(new Set((menungguRef.current ?? '').split('|').filter((k) => k !== butir.kunci)));
      toast({ judul: 'Keputusan diurungkan', teks: `Izin ${butir.nama} kembali menunggu keputusan.` });
      await tulisDaftar(butir, { status: 'Menunggu', catatan_admin: '', disetujui_oleh: '-' }, 'Disetujui', generasi, dikirim);
    } catch (galat) {
      if (!sesiMasihSama(generasi)) return;
      const respons = galat?.response;
      // 429: tombol ditawarkan lagi sesudah `Retry-After`, bila jendela server saat itu masih terbuka.
      const mulai = respons?.status === 429
        ? Date.now() + (bacaRetryAfterDetik(respons.headers) ?? JEDA_ULANG_BAWAAN_DETIK) * 1000 : null;
      const masihBisa = mulai !== null && mulai < batas;
      toast({
        jenis: 'galat',
        judul: masihBisa ? 'Belum bisa diurungkan' : 'Tidak bisa diurungkan',
        teks: pesanGalatUrungkan(galat),
        aksi: masihBisa ? { label: 'Urungkan', mulai, sampai: batas, jalankan: () => urungkan(butir, token, batas, generasi) } : null,
      });
      if (!respons || respons.status >= 500) await tahanSampaiPasti(butir);
      else if (!masihBisa) muatUlang(butir);
    } finally {
      mengurungkanRef.current.delete(butir.kunci);
    }
  };

  const putusan = useMutation(jagaMutasiSesi({
    mutationKey: KUNCI_MUTASI,
    mutationFn: async ({ butir, status, catatan, generasi }) => {
      const hasil = await kirimKeputusan(axiosInstance, butir, status, catatan, () => sesiMasihSama(generasi));
      if (hasil.urungkan) tokenRef.current.set(butir.kunci, { token: hasil.urungkan.token, batas: hasil.batas });
      return hasil.data;
    },
    onSuccess: (data, { butir, status, generasi }) => {
      keputusan.berhasil(butir.kunci);
      const disetujui = status === 'Disetujui';
      const c1 = tokenRef.current.get(butir.kunci);
      tokenRef.current.delete(butir.kunci);
      toast({
        judul: disetujui ? 'Izin disetujui' : 'Izin ditolak',
        teks: disetujui ? teksDisetujui(butir, data) : `Pengajuan ${butir.nama} ditolak.`,
        aksi: c1 && Date.now() < c1.batas
          ? { label: 'Urungkan', sampai: c1.batas, jalankan: () => urungkan(butir, c1.token, c1.batas, generasi) }
          : null,
      });
      tutupBaris(butir);
      tulisDaftar(butir, data, 'Menunggu', generasi);
    },
    onError: (galat, { butir, generasi }) => {
      if (galat.sudahDiputuskan) {
        keputusan.berhasil(butir.kunci);
        toast({ jenis: 'galat', judul: 'Izin sudah diputuskan', teks: `${butir.nama}. ${galat.pesanAntrean}` });
        tutupBaris(butir);
        if (galat.statusSekarang) tulisDaftar(butir, { status: galat.statusSekarang }, 'Menunggu', generasi);
        else muatUlang(butir);
        return;
      }
      if (galat.pesanAntrean) {
        keputusan.catat({ jenis: 'ditolak', teks: galat.pesanAntrean });
        if (galat.usang) muatUlang(butir);
        return;
      }
      const hasil = analisisGalatKeputusan(galat);
      if (hasil.jenis === 'belum_pasti') tahanSampaiPasti(butir);
      else if (galat?.response?.status === 409) muatUlang(butir);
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
    if (adalahBelumPasti(butir.kunci)) {
      toast({ jenis: 'galat', judul: 'Hasil sebelumnya belum pasti', teks: `Daftar izin ${butir.nama} sedang diperiksa ulang.` });
      muatUlang(butir);
      return;
    }
    if (!keputusan.mulai(butir.kunci)) return;
    putusan.mutate({ butir, status, catatan, generasi: ambilGenerasiSesi() }, {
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
    menutup,
    belumPasti: adalahBelumPasti,
  };
}
