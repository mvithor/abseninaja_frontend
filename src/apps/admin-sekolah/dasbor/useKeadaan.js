// Keadaan halaman untuk tiap blok. Memakai kunci kueri yang sama dengan blok, jadi tidak ada permintaan tambahan.
import { useQuery } from '@tanstack/react-query';
import { susunKeadaan } from './aturan/keadaan.js';
import { jumlahSekolah, kueriPenyiapan, kueriRingkasan, kueriSesi, useHariSekolah } from './kueri.js';
import { angkaAtauNull } from './sumber/muat.js';

/** Jawaban penyiapan yang boleh dipakai; null bila belum ada, belum terpasang (404), atau gagal dimuat. */
export const penyiapanSah = ({ data, error }) => (!error && data?.langkah instanceof Set ? data : null);

export function usePenyiapan() {
  return penyiapanSah(useQuery(kueriPenyiapan));
}

export default function useKeadaan() {
  const hariIni = useHariSekolah();
  const penyiapan = usePenyiapan();
  const { data: ringkasan } = useQuery(kueriRingkasan(hariIni));
  const { data: sesi } = useQuery(kueriSesi(hariIni));
  const { data: murid } = useQuery(jumlahSekolah('siswa'));
  return susunKeadaan({
    penyiapan,
    jumlahMurid: angkaAtauNull(murid),
    ringkasan,
    sesiAda: Boolean(sesi?.daftar?.length) && (!sesi.tanggal || sesi.tanggal === hariIni),
    hariIni,
  });
}
