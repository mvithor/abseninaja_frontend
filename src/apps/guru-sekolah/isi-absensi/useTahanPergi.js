// Peringatan sebelum meninggalkan isian yang belum dikirim. Aplikasi memakai BrowserRouter (tanpa useBlocker), jadi
// dijaga empat jalan keluar: tutup atau muat ulang tab (beforeunload), tautan di kerangka (klik ditahan), tombol
// kembali peramban atau gestur ponsel (satu entri riwayat penahan dengan alamat yang sama), dan pindah yang dipicu kode
// seperti beralih portal atau keluar dari menu akun (`penjagaPindah`).
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PERISTIWA_PINDAH } from '../../../utils/penjagaPindah.js';

/** `beranda`: tujuan "Tinggalkan" lewat tombol kembali bila peramban tidak punya riwayat sebelumnya. */
const useTahanPergi = (kotor, beranda = '/dashboard/guru-sekolah') => {
  const navigate = useNavigate();
  const [tunda, setTunda] = useState(null);
  const kotorRef = useRef(kotor);
  kotorRef.current = kotor;
  const penahanRef = useRef(false);

  const pasangPenahan = useCallback(() => {
    if (penahanRef.current) return;
    window.history.pushState({ ...window.history.state, tahanIsi: true }, '');
    penahanRef.current = true;
  }, []);

  useEffect(() => { if (kotor) pasangPenahan(); }, [kotor, pasangPenahan]);

  useEffect(() => {
    const tutupTab = (e) => {
      if (!kotorRef.current) return;
      e.preventDefault();
      e.returnValue = '';
    };
    const kembali = () => {
      if (!penahanRef.current) return;
      penahanRef.current = false;
      if (!kotorRef.current) { window.history.back(); return; } // penahan tersisa sesudah tersimpan: dilewati
      // Dipasang lagi: tombol kembali sering ditekan untuk menutup dialog, dan isian tidak boleh ikut hilang.
      pasangPenahan();
      setTunda({ ke: null });
    };
    const klik = (e) => {
      if (!kotorRef.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target?.closest?.('a[href]');
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
      // Klik sengaja tetap diteruskan: onClick tautan menutup laci atau menunya, dan React Router tidak berpindah bila
      // `defaultPrevented`.
      e.preventDefault();
      setTunda({ ke: url.pathname + url.search });
    };
    const pindah = (e) => {
      if (!kotorRef.current) return;
      e.preventDefault();
      setTunda({ ke: null, lanjut: e.detail.lanjut });
    };
    window.addEventListener(PERISTIWA_PINDAH, pindah);
    window.addEventListener('beforeunload', tutupTab);
    window.addEventListener('popstate', kembali);
    document.addEventListener('click', klik, true);
    return () => {
      window.removeEventListener(PERISTIWA_PINDAH, pindah);
      window.removeEventListener('beforeunload', tutupTab);
      window.removeEventListener('popstate', kembali);
      document.removeEventListener('click', klik, true);
    };
  }, [pasangPenahan]);

  const buka = useCallback((ke) => {
    navigate(ke, { replace: penahanRef.current });
    penahanRef.current = false;
  }, [navigate]);

  return {
    /** Dialog terbuka selama ada tujuan yang ditunda. */
    ditahan: tunda !== null,
    pergi: (ke) => (kotorRef.current ? setTunda({ ke }) : buka(ke)),
    tetap: () => {
      setTunda(null);
      pasangPenahan();
    },
    tinggalkan: () => {
      const { ke, lanjut } = tunda;
      setTunda(null);
      kotorRef.current = false;
      if (lanjut) lanjut();
      else if (ke) buka(ke);
      else if (window.history.length > 2) {
        penahanRef.current = false;
        window.history.go(-2); // penahan dan halaman ini
      } else buka(beranda);
    },
  };
};

export default useTahanPergi;
