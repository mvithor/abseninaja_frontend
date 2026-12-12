import { useEffect } from 'react';

/**
 * Memasang tag `<meta name=... content=...>` selama halaman aktif dan melepasnya saat halaman dilepas (nilai lama tidak
 * disentuh, tag buatan sendiri dihapus). Dipakai halaman yang jalurnya memuat kredensial: `referrer` `no-referrer`
 * menahan Referer pada permintaan keluar sesudah bundel dimuat. `daftar` harus stabil (konstanta modul).
 * @param {ReadonlyArray<readonly [string, string]>} daftar pasangan [nama, isi]
 */
export default function useMetaHalaman(daftar) {
  useEffect(() => {
    if (typeof document === 'undefined' || !document.head) return undefined;
    const dibuat = daftar.map(([nama, isi]) => {
      const meta = document.createElement('meta');
      meta.setAttribute('name', nama);
      meta.setAttribute('content', isi);
      document.head.appendChild(meta);
      return meta;
    });
    return () => dibuat.forEach((meta) => meta.parentNode?.removeChild(meta));
  }, [daftar]);
}
