import { useEffect } from 'react';

/**
 * Memasang tag `<meta name=... content=...>` selama halaman aktif dan melepasnya saat halaman dilepas. Dipakai halaman
 * yang jalurnya memuat kredensial: `referrer` `no-referrer` menahan Referer pada permintaan keluar sesudah bundel dimuat.
 *
 * Melepas elemen `<meta name=referrer>` TIDAK mengembalikan kebijakan referrer dokumen (spek HTML hanya memprosesnya saat
 * elemen dipasang atau berubah), sehingga navigasi SPA keluar dari halaman tetap berkebijakan lama. `pulihan` memetakan nama
 * meta ke nilai yang dipasang tepat sebelum elemen dilepas (mis. `{ referrer: 'strict-origin-when-cross-origin' }`, sama
 * dengan header global netlify.toml). Perilaku peramban ini belum diukur tanpa peramban; yang diuji adalah urutan
 * perubahan DOM. Header awal dokumen (`no-referrer` dari netlify.toml) tetap melekat sampai dokumen dimuat ulang.
 * `daftar` dan `opsi` harus stabil (konstanta modul).
 * @param {ReadonlyArray<readonly [string, string]>} daftar pasangan [nama, isi]
 * @param {{ pulihan?: Record<string, string> }} [opsi]
 */
export default function useMetaHalaman(daftar, opsi) {
  useEffect(() => {
    if (typeof document === 'undefined' || !document.head) return undefined;
    const pulihan = opsi?.pulihan ?? {};
    const dibuat = daftar.map(([nama, isi]) => {
      const meta = document.createElement('meta');
      meta.setAttribute('name', nama);
      meta.setAttribute('content', isi);
      document.head.appendChild(meta);
      return [nama, meta];
    });
    return () => dibuat.forEach(([nama, meta]) => {
      if (Object.hasOwn(pulihan, nama)) meta.setAttribute('content', pulihan[nama]);
      meta.parentNode?.removeChild(meta);
    });
  }, [daftar, opsi]);
}
