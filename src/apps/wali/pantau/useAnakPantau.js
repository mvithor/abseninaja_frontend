import { useSearchParams } from 'react-router-dom';
import { useNamaAnakBeranda } from 'src/components/wali-mobile/useMobileWali';

/**
 * Daftar anak dari `/profile/nama-anak` (PRD §7.2) + anak terpilih di `?anak=` (bertahan saat refresh). Permintaannya sama
 * (dan secache) dengan Beranda, sehingga anak di sekolah lain ikut terdaftar.
 * Bentuk anak: { id, nama, utama, sekolah, zona }.
 */
const useAnakPantau = () => {
  const [sp, setSp] = useSearchParams();
  const q = useNamaAnakBeranda();
  const daftar = (q.data?.data || []).map((a) => ({ id: a.siswa_id, nama: a.nama_siswa, utama: Boolean(a.is_wali_utama), sekolah: a.nama_sekolah, zona: a.timezone_sekolah }));
  const dariUrl = sp.get('anak');
  const anak = daftar.find((a) => a.id === dariUrl) || daftar[0] || null;
  const pilih = (id) =>
    setSp(
      (prev) => {
        const n = new URLSearchParams(prev);
        n.set('anak', id);
        return n;
      },
      { replace: true },
    );
  return { q, daftar, anak, pilih };
};

export default useAnakPantau;
