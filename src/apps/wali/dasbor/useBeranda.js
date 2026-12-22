// Sumber data Beranda Orang Tua. Permintaan per anak hanya dua jenis (tugas, dan rincian isian bila belum lengkap); tidak
// ada yang bertambah mengikuti jumlah baris. Bila server sudah punya /api/v1/wali/beranda, keduanya tidak diminta.
// `ambil: false` (lencana menu) hanya membaca cache: tidak ada permintaan dari halaman lain.
import { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { useQueries, useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import axiosMobile from 'src/components/wali-mobile/apiMobile';
import { jenisGalatMobile, MOBILE_API, TAJUK_PILIH_ANAK } from 'src/components/wali-mobile/mobileConfig';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { useIzinBeranda } from 'src/components/wali-mobile/useMobileWali';
import { kunciData, useDaftarAnak } from 'src/components/wali-data/useAnakWali';
import { bolehUlang, ROLE_WALI, WALI_API } from 'src/components/wali-data/waliConfig';
import { ISI_DATA_ANAK_SIAP } from 'src/apps/wali/navWali';
import {
  adaPilihAnak, agregatMemuat, bacaAgregat, BATAS_TUGAS, izinMenunggu, tugasDariDaftar,
} from './dataBeranda';

const KOSONG = Object.freeze([]);
const SEGAR_AGREGAT = 5 * 60_000;

/** Ringkasan gabungan server. 404 berarti server belum punya rutenya: disimpan sebagai null dan tidak dicoba lagi. */
const useAgregat = (ambil) => {
  const userId = useSelector((state) => state.user?.userId ?? null);
  const wali = useSelector((state) => state.user?.role === ROLE_WALI);
  const q = useQuery({
    queryKey: ['wali-beranda', userId],
    queryFn: async () => {
      try {
        return (await axiosInstance.get(`${WALI_API}/beranda`)).data ?? null;
      } catch (err) {
        if (err?.response?.status === 404) return null;
        throw err;
      }
    },
    enabled: wali && ambil,
    staleTime: (kueri) => (kueri.state.data === null ? Infinity : SEGAR_AGREGAT),
    retry: false,
  });
  return { q, menunggu: wali && ambil && q.isPending };
};

/** Isian data anak (/api/v1/wali). Hanya dipakai selama ISI_DATA_ANAK_SIAP. */
export const useIsianBeranda = ({ ambil = true } = {}) => {
  const userId = useSelector((state) => state.user?.userId ?? null);
  const wali = useSelector((state) => state.user?.role === ROLE_WALI);
  const { q, menunggu } = useAgregat(ambil && ISI_DATA_ANAK_SIAP);
  const daftar = useDaftarAnak({ ambil: ambil && ISI_DATA_ANAK_SIAP });
  const agregat = useMemo(() => bacaAgregat(q.data), [q.data]);
  const list = daftar.data || KOSONG;
  const dariAgregat = agregatMemuat(agregat, list.map((a) => a.id), 'data');
  // Rincian hanya untuk menyebut bagian berikutnya, jadi anak yang sudah lengkap tidak diminta.
  const rinci = useQueries({
    queries: list.map((a) => ({
      queryKey: kunciData(a.id, userId),
      queryFn: async () => (await axiosInstance.get(`${WALI_API}/anak/${a.id}/data`)).data?.data || null,
      enabled: ambil && wali && !menunggu && !dariAgregat && a.bagian_lengkap < a.total_bagian,
      staleTime: 15_000,
      retry: bolehUlang,
    })),
  });
  return {
    agregat,
    menunggu,
    daftar,
    anak: list.map((a, i) => ({ ...a, ...(agregat[a.id]?.data || {}), status: agregat[a.id]?.data?.status ?? rinci[i]?.data?.status })),
  };
};

/** Tugas tertunda per anak dan jumlah izin yang menunggu. `nama`: kueri profile/nama-anak; `anak`: hasil susunAnak. */
export const useTugasIzin = ({ nama, anak, isian, ambil = true }) => {
  const { status, userId } = useSesiMobile();
  const aktif = status === 'aktif';
  const fitur = adaPilihAnak(nama.data);
  const agregat = isian?.agregat;
  const menunggu = Boolean(isian?.menunggu);
  const ids = anak.map((a) => a.id);
  const dariTugas = agregatMemuat(agregat, ids, 'tugas');
  // Ringkasan bisa lebih lama dari daftar anak: anak yang sudah dilepas tidak ikut dijumlah.
  const idIzin = ids.length ? ids : Object.keys(agregat || {});
  const dariIzin = agregatMemuat(agregat, idIzin, 'izin');
  // Tanpa penanda server, `siswa_id` diabaikan: tugas hanya boleh ditempelkan bila anaknya satu.
  const bisaPerAnak = fitur || anak.length === 1;

  const kueri = useQueries({
    queries: anak.map((a) => ({
      queryKey: ['wali-mobile', 'beranda', 'tugas', a.id, fitur, userId],
      queryFn: () => axiosMobile.get(`${MOBILE_API}/tugas-mapel-anak`, {
        params: { siswa_id: fitur ? a.id : undefined, limit: BATAS_TUGAS }, headers: TAJUK_PILIH_ANAK,
      }).then((r) => r.data),
      enabled: ambil && aktif && !menunggu && !dariTugas && bisaPerAnak,
      staleTime: 60_000,
      retry: false,
    })),
  });
  const izinQ = useIzinBeranda({ enabled: ambil && !menunggu && !dariIzin });

  const perAnak = Object.fromEntries(anak.map((a, i) => [
    a.id,
    dariTugas ? agregat[a.id].tugas : (bisaPerAnak ? tugasDariDaftar(kueri[i]?.data, fitur ? a.id : null) : null),
  ]));
  // Gagal, atau jawabannya bukan milik anak yang diminta.
  const rusak = (a, i) => !dariTugas && bisaPerAnak && Boolean(kueri[i]?.isError || (kueri[i]?.data && !perAnak[a.id]));
  const gagal = anak.filter(rusak);

  return {
    fitur,
    perAnak,
    tanpaPilih: !bisaPerAnak && !dariTugas && anak.length > 0,
    memuatTugas: !dariTugas && bisaPerAnak && anak.some((a, i) => !perAnak[a.id] && !kueri[i]?.isError && !kueri[i]?.data),
    gagalTugas: gagal.map((a) => a.panggil),
    ulangTugas: () => anak.forEach((a, i) => rusak(a, i) && kueri[i].refetch()),
    izin: dariIzin ? idIzin.reduce((n, id) => n + agregat[id].izin, 0) : izinMenunggu(izinQ.data, fitur),
    memuatIzin: !dariIzin && (menunggu || Boolean(izinQ.isPending)),
    izinKhususUtama: !dariIzin && izinQ.isError && jenisGalatMobile(izinQ.error) === 'bukan-utama',
  };
};

/** Jam berjalan (tiap menit) untuk pelajaran yang sedang berlangsung dan label tenggat. */
export const useSekarang = () => {
  const [sekarang, setSekarang] = useState(() => Date.now());
  useEffect(() => {
    const pewaktu = setInterval(() => setSekarang(Date.now()), 60_000);
    pewaktu?.unref?.();
    return () => clearInterval(pewaktu);
  }, []);
  return sekarang;
};
