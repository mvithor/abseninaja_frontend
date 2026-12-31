// Keputusan nyala atau mati pencatatan galat. Fungsi murni: dipakai aplikasi (`import.meta.env`),
// `vite.config.js` (`process.env`), dan uji `node:test`.

export const DAFTAR_LINGKUNGAN = Object.freeze(['production', 'uji', 'development']);

const teks = (nilai) => (typeof nilai === 'string' ? nilai.trim() : '');

// DSN Sentry: https://<kunci publik>@<host>/<nomor proyek>. Nilai lain dianggap mati, supaya salah isi
// tidak pernah mengirim data ke alamat tak dikenal lewat http.
const adalahDsn = (nilai) => {
  try {
    const url = new URL(nilai);
    return url.protocol === 'https:' && url.username !== '' && /\/\d+$/.test(url.pathname);
  } catch {
    return false;
  }
};

/** Laju pelacakan kinerja 0..1, ditulis sebagai angka desimal biasa. Kosong, tidak sah, atau di luar rentang: 0. */
export function bacaLajuLacak(nilai) {
  const isi = teks(nilai);
  if (!/^(\d+(\.\d+)?|\.\d+)$/.test(isi)) return 0;
  const laju = Number(isi);
  return laju <= 1 ? laju : 0;
}

/** `null` berarti pencatatan galat mati total. `lajuLacak` hanya ada bila pelacakan kinerja menyala. */
export function bacaKonfigurasi(env) {
  const dsn = teks(env?.VITE_SENTRY_DSN);
  if (!dsn || env.MODE === 'test' || !adalahDsn(dsn)) return null;

  const diminta = teks(env.VITE_SENTRY_ENVIRONMENT);
  // Build tanpa variabel yang sah dianggap "uji": lebih baik salah ke arah itu daripada mencemari "production".
  const lingkungan = DAFTAR_LINGKUNGAN.includes(diminta) ? diminta : (env.DEV ? 'development' : 'uji');

  const lajuLacak = bacaLajuLacak(env.VITE_SENTRY_TRACES_SAMPLE_RATE);

  return { dsn, lingkungan, rilis: teks(env.VITE_SENTRY_RELEASE) || undefined, ...(lajuLacak > 0 && { lajuLacak }) };
}

export function buatRilis({ versi, komit } = {}) {
  const sha = /^[0-9a-f]{7,40}$/i.test(teks(komit)) ? teks(komit).slice(0, 12) : 'lokal';
  return `abseninaja-web@${versi}+${sha}`;
}

/** Source map hanya dibuat dan diunggah bila token ada; organisasi dan proyek wajib dari lingkungan. */
export function konfigurasiUnggahSumber(env) {
  const token = teks(env?.SENTRY_AUTH_TOKEN);
  if (!token) return { aktif: false, peringatan: null };

  const organisasi = teks(env.SENTRY_ORG);
  const proyek = teks(env.SENTRY_PROJECT);
  const kurang = [!organisasi && 'SENTRY_ORG', !proyek && 'SENTRY_PROJECT'].filter(Boolean);
  if (kurang.length > 0) {
    return {
      aktif: false,
      peringatan: `SENTRY_AUTH_TOKEN terisi tetapi ${kurang.join(' dan ')} kosong: source map tidak dibuat dan tidak diunggah.`,
    };
  }
  return { aktif: true, token, organisasi, proyek, peringatan: null };
}
