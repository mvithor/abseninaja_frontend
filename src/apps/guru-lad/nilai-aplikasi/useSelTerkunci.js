import { useEffect, useMemo, useState } from 'react';
import { TANPA_KUNCI, pisahTerkunci, teksIsianDibuang } from './aturan';

/**
 * Sel terkunci sebuah grid: dari server, ditambah yang baru diketahui dari penolakan 409 (berlaku sampai data server yang
 * baru tiba). Isian pada sel yang ternyata terkunci dibuang dan diberitahukan; isian lain tidak disentuh.
 */
export default function useSelTerkunci({
  dariServer = TANPA_KUNCI, edit, setEdit, setPesan,
}) {
  const [ditolak, setDitolak] = useState({ dasar: dariServer, kunci: TANPA_KUNCI });
  const tambahan = ditolak.dasar === dariServer ? ditolak.kunci : TANPA_KUNCI;
  const terkunci = useMemo(
    () => (tambahan.size ? new Set([...dariServer, ...tambahan]) : dariServer),
    [dariServer, tambahan],
  );

  useEffect(() => {
    const { bebas, jumlah } = pisahTerkunci(edit, terkunci);
    if (jumlah === 0) return;
    setEdit(bebas);
    setPesan({ jenis: 'warning', teks: teksIsianDibuang(jumlah) });
  }, [terkunci, edit, setEdit, setPesan]);

  const tandai = (daftar) => setDitolak({ dasar: dariServer, kunci: new Set([...tambahan, ...daftar]) });
  return { terkunci, tandai };
}
