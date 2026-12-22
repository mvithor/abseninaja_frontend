// Penjaga jaringan mode demo (lapis kedua; lapis pertama adalah adapter axios). Modul tanpa efek samping.
//  1. CSP: fetch, XHR, WebSocket, sendBeacon, gambar, bingkai, media, dan kiriman formulir hanya ke origin situs ini
//     (juga blob dan data); plugin ditolak. Ini yang menahan Sentry, soket, dan API bila variabel lingkungan ternyata
//     terisi, serta gambar dari luar yang tidak terekam. Gaya dan huruf tidak dibatasi.
//  2. `fetch` dan XHR ke jalur `/api/` ditolak, juga pada origin sama.
//  3. Meta robots noindex.

export const PENANDA_DEMO = 'PENANDA-DEMO-ABSENINAJA';
// Literal, bukan `join()`: panggilan di tingkat modul ikut terbawa ke build biasa (dijaga `bundelBiasa.test.js`).
export const KEBIJAKAN = "connect-src 'self' blob: data:; img-src 'self' blob: data:; frame-src 'self' blob:; "
  + "media-src 'self' blob: data:; object-src 'none'; form-action 'self'";

const adalahJalurApi = (url) => {
  try {
    const alamat = new URL(String(url?.url ?? url), 'http://demo.invalid');
    // Isi data dan blob bukan permintaan jaringan (base64 bisa kebetulan memuat "/api/").
    if (alamat.protocol === 'data:' || alamat.protocol === 'blob:') return false;
    return /(^|\/)api\//.test(alamat.pathname);
  } catch {
    return true;
  }
};

const galatTertutup = () => new TypeError(`${PENANDA_DEMO}: permintaan API diblokir di mode demo`);

export function pasangPenjagaJaringan(lingkup = globalThis) {
  const fetchAsli = lingkup.fetch;
  if (typeof fetchAsli === 'function') {
    lingkup.fetch = (masukan, opsi) => (adalahJalurApi(masukan)
      ? Promise.reject(galatTertutup())
      : fetchAsli.call(lingkup, masukan, opsi));
  }
  const xhr = lingkup.XMLHttpRequest?.prototype;
  if (xhr?.open) {
    const bukaAsli = xhr.open;
    xhr.open = function open(metode, url, ...sisa) {
      if (adalahJalurApi(url)) throw galatTertutup();
      return bukaAsli.call(this, metode, url, ...sisa);
    };
  }
}

export function pasangMeta(dokumen) {
  const tambah = (atribut) => {
    const meta = dokumen.createElement('meta');
    Object.entries(atribut).forEach(([nama, nilai]) => meta.setAttribute(nama, nilai));
    dokumen.head.appendChild(meta);
  };
  tambah({ 'http-equiv': 'Content-Security-Policy', content: KEBIJAKAN });
  tambah({ name: 'robots', content: 'noindex, nofollow' });
}
