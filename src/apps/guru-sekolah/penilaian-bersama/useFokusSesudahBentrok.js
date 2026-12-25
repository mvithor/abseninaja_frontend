// Sesudah dialog bentrok ditutup, fokus papan ketik kembali ke kotak nilai yang terakhir dipakai. Selagi dikirim,
// kotak dan tombol simpannya mati, jadi fokus sudah jatuh ke body sebelum dialog dibuka: dialog tidak punya tempat untuk
// mengembalikannya.
import { useEffect, useRef } from 'react';

const useFokusSesudahBentrok = (bentrok, mengirim) => {
  const kotak = useRef(null);
  const tertunda = useRef(false);

  useEffect(() => {
    const ingat = (e) => { if (e.target?.matches?.('input[data-kn]')) kotak.current = e.target; };
    globalThis.document?.addEventListener('focusin', ingat);
    return () => globalThis.document?.removeEventListener('focusin', ingat);
  }, []);

  useEffect(() => {
    if (bentrok) { tertunda.current = true; return; }
    // "Pakai isian saya" mengirim lagi: kotaknya baru bisa difokus sesudah selesai.
    if (!tertunda.current || mengirim) return;
    tertunda.current = false;
    if (!kotak.current?.isConnected || kotak.current.disabled) return;
    kotak.current.focus();
    kotak.current.select();
  }, [bentrok, mengirim]);
};

export default useFokusSesudahBentrok;
