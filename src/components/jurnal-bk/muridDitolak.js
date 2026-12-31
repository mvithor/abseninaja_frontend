// Murid yang aksesnya ditolak server (403/404) pada sesi ini. Id-nya tidak dapat dipilih atau terkirim sampai ada jawaban
// sukses dari permintaan yang dimulai SESUDAH penolakan itu (profil, riwayat, atau hasil pencarian yang memuatnya).
// Dicatat per QueryClient dan per generasi sesi: sesi atau lingkup berganti, catatannya kosong lagi.
import { useCallback, useSyncExternalStore } from 'react';
import { lupakanMurid } from '../../apps/guru-bk/muridTerakhir.js';
import { ambilGenerasiSesi, daftarkanPendengarGenerasi } from '../../utils/cacheSesi.js';

const KOSONG = Object.freeze({ ids: new Set(), tolakan: 0 });
const gudang = new WeakMap();
const pendengar = new Set();

/** { ids: Set id yang ditahan, tolakan: nomor urut penolakan }. Objeknya tetap sama sampai isinya berubah. */
export const ambilTolakan = (queryClient) => {
  const catatan = gudang.get(queryClient);
  return catatan && catatan.generasi === ambilGenerasiSesi() ? catatan.isi : KOSONG;
};

const simpan = (queryClient, isi) => {
  gudang.set(queryClient, { generasi: ambilGenerasiSesi(), isi });
  pendengar.forEach((fn) => fn());
};

export const tolakMurid = (queryClient, id) => {
  if (!id) return;
  lupakanMurid(id); // pintasan pencarian tidak menyebut namanya lagi
  const { ids, tolakan } = ambilTolakan(queryClient);
  simpan(queryClient, { ids: new Set([...ids, id]), tolakan: tolakan + 1 });
};

/**
 * Menjalankan `ambil`, lalu melepas id pada jawabannya dari daftar tolak. Jawaban permintaan yang dimulai sebelum penolakan
 * terakhir bukan bukti akses baru.
 */
export const mintaBuktiAkses = async (queryClient, ambil, idDari) => {
  const sebelum = ambilTolakan(queryClient).tolakan;
  const hasil = await ambil();
  const { ids, tolakan } = ambilTolakan(queryClient);
  const terbukti = tolakan === sebelum ? idDari(hasil).filter((id) => ids.has(id)) : [];
  if (terbukti.length) simpan(queryClient, { ids: new Set([...ids].filter((id) => !terbukti.includes(id))), tolakan });
  return hasil;
};

export const useTolakanMurid = (queryClient) => {
  const langgan = useCallback((fn) => {
    pendengar.add(fn);
    const lepas = daftarkanPendengarGenerasi(fn);
    return () => {
      pendengar.delete(fn);
      lepas();
    };
  }, []);
  const ambil = () => ambilTolakan(queryClient);
  return useSyncExternalStore(langgan, ambil, ambil);
};
