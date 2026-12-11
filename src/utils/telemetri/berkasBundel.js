// Daftar berkas bundel aplikasi sendiri. Dibuat saat build dan ditanam di `index.html`, lalu dibaca saat
// aplikasi berjalan: hanya alamat yang tercatat di sini yang boleh muncul pada bingkai tumpukan, sehingga nama
// berkas yang dikirim tidak pernah berasal dari data (alamat pihak lain, ekstensi, `eval`, atau `sourceURL`).

export const ID_DAFTAR_BUNDEL = 'berkas-bundel';

/** Plugin Vite: menanam jalur setiap potongan JavaScript hasil build ke `index.html`. */
export function pluginDaftarBundel() {
  let dasar = '/';
  return {
    name: 'abseninaja-daftar-bundel',
    apply: 'build',
    configResolved(config) {
      dasar = config.base;
    },
    transformIndexHtml: {
      order: 'post',
      handler(_html, { bundle }) {
        const jalur = Object.values(bundle ?? {})
          .filter((hasil) => hasil.type === 'chunk')
          .map((potongan) => `${dasar}${potongan.fileName}`)
          .sort();
        return [{
          tag: 'script',
          attrs: { type: 'application/json', id: ID_DAFTAR_BUNDEL },
          children: JSON.stringify(jalur),
          injectTo: 'head',
        }];
      },
    },
  };
}

/** `Map` alamat lengkap pada asal aplikasi → bentuk yang dikirim (`app:///assets/…`). Isi tak sah: kosong. */
export function bacaDaftarBundel(teks, asal) {
  try {
    return new Map(JSON.parse(teks)
      .filter((jalur) => typeof jalur === 'string' && jalur.startsWith('/'))
      .map((jalur) => [`${asal}${jalur}`, `app://${jalur}`]));
  } catch {
    return new Map();
  }
}
