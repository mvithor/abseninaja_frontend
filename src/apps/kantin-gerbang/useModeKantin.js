// Mode menu kantin akun yang sedang masuk. Satu-satunya permintaan tambahan: daftar unit kantin, hanya untuk admin sekolah
// yang sakelarnya mati, dengan kunci cache yang sama dengan halaman Unit Kantin.
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import { ambilDaftarUnitKantin } from '../admin-sekolah/kantin/api';
import { KUNCI_KANTIN_SEKOLAH } from '../admin-sekolah/kantin/kantinSekolah';
import { sesiAdminAktif } from '../admin-sekolah/opsiDaftarIzin';
import { adaUnitKantin, modeKantin, sakelarKantin } from './aturanKantin';

const SEGAR_RIWAYAT_MS = 5 * 60 * 1000;
// Gerbang riwayat menunggu pengambilan pertama, jadi ulangnya sekali saja, bukan bawaan tiga kali berjeda menaik.
const ULANG_RIWAYAT = 1;
const JEDA_ULANG_MS = 1000;

export const kunciUnitKantin = (userId) => [KUNCI_KANTIN_SEKOLAH.unit, userId, 'semua-tautan'];

export const useUnitKantinSaatMati = () => {
  const user = useSelector((state) => state.user);
  const perlu = sesiAdminAktif(user) && sakelarKantin(user) === 'mati';
  return useQuery({
    queryKey: kunciUnitKantin(user?.userId),
    queryFn: () => ambilDaftarUnitKantin({ page: 1, limit: 100 }),
    enabled: perlu,
    staleTime: SEGAR_RIWAYAT_MS,
    retry: ULANG_RIWAYAT,
    retryDelay: JEDA_ULANG_MS,
  });
};

export default function useModeKantin() {
  const user = useSelector((state) => state.user);
  const unit = useUnitKantinSaatMati();
  return modeKantin(user, adaUnitKantin(unit.data));
}
