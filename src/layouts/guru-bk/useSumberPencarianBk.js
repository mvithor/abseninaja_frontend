import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import useDebouncedValue from 'src/hooks/useDebouncedValue';
import { muridTerakhir } from 'src/apps/guru-bk/muridTerakhir';
import { useKueriPrivat } from 'src/components/jurnal-bk/useKueriPrivat';
import { JEDA_MS, rapikanKata } from '../admin-sekolah/pencarian.js';
import { opsiSumberBk } from './pencarianBk.js';
import useKonteksKerangkaBk from './useKonteksKerangkaBk.js';

/**
 * Sumber pencarian portal BK. Permintaan baru hanya dikirim setelah kata berhenti berubah selama JEDA_MS. `terbuka`: panel
 * hasil sedang tampil; tiap kali dibuka, hasil murid diminta lagi.
 */
export default function useSumberPencarianBk(kata, { terbuka = true } = {}) {
  const kataTertunda = useDebouncedValue(terbuka ? rapikanKata(kata) : '', JEDA_MS);
  const { konteks, aktif } = useKonteksKerangkaBk();
  const koordinator = Boolean(konteks?.is_koordinator);
  const opsi = opsiSumberBk(axiosInstance, { kataTertunda, aktif, koordinator });
  // Hasil murid memuat nama: hanya jawaban sukses pada pembukaan dan kata ini.
  const { queryKey, ...opsiMurid } = opsi.murid;
  const kueriMurid = useKueriPrivat({ ...opsiMurid, kunci: queryKey, saringan: queryKey });
  const murid = { data: kueriMurid.data, isError: kueriMurid.gagal };
  const referensi = useQuery(opsi.kelas);
  const binaan = konteks?.kelas || [];
  // Anggota biasa: murid yang kelasnya sudah tidak dibinanya tidak disebut lagi.
  const terakhir = koordinator ? muridTerakhir() : muridTerakhir().filter((m) => binaan.some((k) => k.id === m.kelas?.id));
  return { kataTertunda, sumber: { aktif, koordinator, murid, kelas: koordinator ? referensi : { data: binaan }, terakhir } };
}
