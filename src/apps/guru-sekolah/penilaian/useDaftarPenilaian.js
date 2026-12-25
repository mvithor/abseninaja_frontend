// Data menu Penilaian: empat daftar (praktik dan tes, PTS, PAS, tugas), masing-masing satu permintaan per halaman server.
// Tidak ada permintaan per kartu atau per murid; urutan dan saringan dikerjakan di peramban (aturanDaftar.js).
import { useQuery } from '@tanstack/react-query';
import { rekamSesi } from '../../../utils/cacheSesi.js';
import { ulangiMuat } from '../penilaian-bersama/galatPenilaian.js';
import { muatSemua } from './aturanDaftar.js';
import { jenisDiminta } from './aturanSesi.js';

const BATAS_SESI = 100;
const BATAS_TUGAS = 50;
const SEGAR = { gcTime: 0, retry: ulangiMuat };

export default function useDaftarPenilaian(api, userId) {
  const daftarSesi = (jenis, kunciBaris) => () => {
    const konfig = { sesiMasihSama: rekamSesi() };
    return muatSemua((page, limit) => api.daftarPenilaian({ jenis, page, limit }, konfig), BATAS_SESI, kunciBaris);
  };
  const harian = useQuery({
    queryKey: ['guru-penilaian-sesi', userId, 'harian'],
    queryFn: daftarSesi(jenisDiminta('HARIAN'), (b) => b.penilaian_id),
    ...SEGAR,
  });
  const pts = useQuery({ queryKey: ['guru-penilaian-sesi', userId, 'PTS'], queryFn: daftarSesi('PTS', (b) => b.offering_id), ...SEGAR });
  const pas = useQuery({ queryKey: ['guru-penilaian-sesi', userId, 'PAS'], queryFn: daftarSesi('PAS', (b) => b.offering_id), ...SEGAR });
  const tugas = useQuery({
    queryKey: ['guru-penilaian-tugas', userId],
    queryFn: () => {
      const konfig = { sesiMasihSama: rekamSesi() };
      return muatSemua((page, limit) => api.tugasSiapDinilai({ page, limit }, konfig), BATAS_TUGAS, (t) => t.id);
    },
    ...SEGAR,
  });
  return { harian, pts, pas, tugas };
}
