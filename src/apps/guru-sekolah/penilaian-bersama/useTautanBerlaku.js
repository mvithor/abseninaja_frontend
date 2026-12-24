// Tautan LAD yang sedang berlaku untuk satu penilaian (GET lad/kelas/:id/nilai-aplikasi, kontrak bagian 8 butir 5).
// Dibaca hanya selama dialog pemakaian terbuka: satu permintaan, tanpa cache sesudah ditutup. Yang disimpan hanya tautannya.
import { useQuery } from '@tanstack/react-query';
import { ulangiMuat } from './galatPenilaian.js';

export default function useTautanBerlaku(api, userId, kelasMapelId, asal, asalRef) {
  return useQuery({
    queryKey: ['guru-tautan-lad', userId, kelasMapelId, asal, asalRef],
    queryFn: async () => {
      const jawaban = await api.nilaiAplikasi(kelasMapelId);
      // Jawaban berbentuk lain tidak boleh terbaca sebagai "belum ditautkan".
      if (!Array.isArray(jawaban?.penilaian)) throw new Error('Jawaban tautan tidak dikenal.');
      return { tautan: jawaban.penilaian.find((p) => p.asal === asal && p.asal_ref === asalRef)?.tautan ?? null };
    },
    enabled: Boolean(kelasMapelId),
    retry: ulangiMuat,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}
