import { useSearchParams } from 'react-router-dom';

/** Nomor halaman daftar di `?halaman=` (bertahan saat muat ulang dan tombol kembali). */
const useHalamanUrl = () => {
  const [sp, setSp] = useSearchParams();
  const n = Number(sp.get('halaman'));
  // Batas atas mengikuti server (di atasnya dijawab 422 tanpa jalan kembali).
  const halaman = Number.isInteger(n) && n > 0 && n <= 100000 ? n : 1;
  const ubah = (p) =>
    setSp((prev) => {
      const next = new URLSearchParams(prev);
      if (p > 1) next.set('halaman', String(p));
      else next.delete('halaman');
      return next;
    });
  return [halaman, ubah];
};

export default useHalamanUrl;
