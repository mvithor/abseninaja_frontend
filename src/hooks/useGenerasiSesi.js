import { useSyncExternalStore } from 'react';
import { ambilGenerasiSesi, daftarkanPendengarGenerasi } from 'src/utils/cacheSesi';

/**
 * Generasi sesi sekarang, sebagai nilai React. Berubah tiap sesi berakhir atau lingkup otorisasi (sekolah, persona) berganti.
 * Dipakai sebagai `key` untuk memasang ulang tampilan privat (halaman, dialog) supaya state lokal dan memori pengamat (mis.
 * `placeholderData`, `initialData`) milik lingkup lama tidak tampil sambil menunggu GET baru.
 */
export default function useGenerasiSesi() {
  return useSyncExternalStore(daftarkanPendengarGenerasi, ambilGenerasiSesi, ambilGenerasiSesi);
}
