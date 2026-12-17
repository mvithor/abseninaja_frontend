import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { ulangKueri } from './semesterKosong.js';
import { bacaGalat } from '../apps/presensi-pegawai/apiPresensiPegawai.js';
import { adalahJalurPresensi } from '../apps/presensi-pegawai/sesiPresensi.js';

/** QueryClient aplikasi. Kueri yang menetapkan `retry` sendiri tetap memakai miliknya. */
export function buatKlienKueri() {
  // 403 fitur presensi mati di tengah sesi: status fitur dibaca ulang, sehingga menu, kartu, dan gerbang rute mengikuti tanpa
  // menunggu waktu segar konteks. Konteks sesi presensi terbatas tidak membawa status fitur, jadi tidak ikut.
  const segarkanKonteks = (galat) => {
    if (!(galat?.fiturMati ?? bacaGalat(galat).fiturMati)) return;
    klien.invalidateQueries(
      { queryKey: ['konteks'], predicate: (kueri) => !adalahJalurPresensi(kueri.queryKey[2]) },
      { cancelRefetch: false },
    );
  };
  const klien = new QueryClient({
    defaultOptions: { queries: { retry: ulangKueri } },
    queryCache: new QueryCache({ onError: segarkanKonteks }),
    mutationCache: new MutationCache({ onError: segarkanKonteks }),
  });
  return klien;
}
