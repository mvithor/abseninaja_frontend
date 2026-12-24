// Data satu semester penyusunan jadwal: enam daftar, jumlah permintaannya tetap berapa pun banyaknya kelas dan jam.
// Kunci kueri berawalan sama dengan kunci daftar lama, sehingga tulisan dari layar mana pun ikut menyegarkannya.
// Di ruang semester Waka, parameter `semester_id` dipasang pada rute yang disebut kontrak (semesterSusun.js).
import { useQuery } from '@tanstack/react-query';
import axiosInstance from '../../../utils/axiosInstance.js';
import { opsiKelasDropdown } from '../opsiDropdown.js';
import { daftar } from './susun.js';

const API = '/api/v1/admin-sekolah';

const ambil = (jalur) => async () => {
  const res = await axiosInstance.get(`${API}${jalur}`);
  return daftar(res.data?.data);
};

export const KUERI = Object.freeze({
  mapel: { queryKey: ['mataPelajaran'], jalur: '/mata-pelajaran' },
  offering: { queryKey: ['mataPelajaran', 'offering'], jalur: '/dropdown/offering' },
  guruMapel: { queryKey: ['guru-mapel-paged', 'dropdown'], jalur: '/dropdown/guru-mapel' },
  jadwal: { queryKey: ['jadwal-mapel-paged', 'semua'], jalur: '/jadwal-mapel?limit=all' },
  waktu: { queryKey: ['waktu-paged', 'dropdown'], jalur: '/dropdown/waktu' },
  hari: { queryKey: ['hariOptions', 'susun'], jalur: '/dropdown/hari' },
});

export const opsiSusunan = (nama) => ({
  queryKey: KUERI[nama].queryKey, queryFn: ambil(KUERI[nama].jalur), refetchOnWindowFocus: false,
});

const NAMA_GURU = { queryKey: ['guruOptions', 'susun'], queryFn: ambil('/dropdown/guru'), refetchOnWindowFocus: false };

export const useGuruSemua = () => useQuery(NAMA_GURU);

/** Sesudah tulisan: semua daftar yang memuat mapel, pengampu, jam, atau jadwal dibaca ulang. */
export function segarkanSusunan(queryClient) {
  [['mataPelajaran'], ['mapelDetail'], ['guru-mapel-paged'], ['jadwal-mapel-paged'], ['waktu-paged']]
    .forEach((queryKey) => queryClient.invalidateQueries({ queryKey }));
}

const bentuk = (q) => ({
  data: Array.isArray(q.data) ? q.data : null,
  memuat: Boolean(q.isLoading),
  galat: q.isError ? (q.error ?? true) : null,
  ulang: q.refetch,
});

/**
 * `perlu`: nama daftar yang dibaca. Tiap butir `{ data (null = belum ada), memuat, galat, ulang }`.
 * Semua hook dipanggil pada tiap render; yang tidak diminta dimatikan.
 */
export default function useSusunan(perlu) {
  const pakai = (nama) => ({ ...opsiSusunan(nama), enabled: perlu.includes(nama) });
  const mapel = useQuery(pakai('mapel'));
  const offering = useQuery(pakai('offering'));
  const guruMapel = useQuery(pakai('guruMapel'));
  const jadwal = useQuery(pakai('jadwal'));
  const waktu = useQuery(pakai('waktu'));
  const hari = useQuery(pakai('hari'));
  const kelas = useQuery({ ...opsiKelasDropdown(axiosInstance), enabled: perlu.includes('kelas') });
  return {
    mapel: bentuk(mapel),
    offering: bentuk(offering),
    guruMapel: bentuk(guruMapel),
    jadwal: bentuk(jadwal),
    waktu: bentuk(waktu),
    hari: bentuk(hari),
    kelas: bentuk(kelas),
  };
}
