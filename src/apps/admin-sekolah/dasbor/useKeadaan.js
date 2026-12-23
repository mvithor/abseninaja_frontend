// Keadaan halaman untuk tiap blok. Memakai kunci kueri yang sama dengan blok, jadi tidak ada permintaan tambahan.
import { useQuery } from '@tanstack/react-query';
import { susunKeadaan } from './aturan/keadaan.js';
import { jumlahSekolah, kueriPenyiapan, kueriRingkasan, useHariSekolah, useSesiHariIni } from './kueri.js';
import { sesiSegar } from './sumber/sesi.js';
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
  const { data: sesi } = useSesiHariIni();
  const { data: murid } = useQuery(jumlahSekolah('siswa'));
  return susunKeadaan({
    penyiapan,
    jumlahMurid: angkaAtauNull(murid),
    ringkasan,
    sesiAda: sesiSegar(sesi, hariIni) && sesi.daftar.length > 0,
    hariIni,
  });
}
