// Galat memuat GET /guru/perangkat-ajar menjadi keadaan layar: 403 berarti guru tanpa penugasan atau semester libur
// (keadaan kosong), 429 dan 503 membawa jeda dari Retry-After.

import { detikDariRetryAfter } from '../../apps/kepala-sekolah/tenggat.js';

const bacaHeader = (headers, nama) => headers?.[nama] ?? headers?.get?.(nama) ?? null;

export const uraiGalatDaftarGuru = (error) => {
  const status = error?.response?.status;
  if (status === 403) {
    return {
      jenis: 'tanpa_penugasan',
      bisaCobaLagi: false,
      pesan: 'Belum ada penugasan mengajar pada semester ini, atau semester sedang libur. Perangkat ajar muncul setelah penugasan diatur admin sekolah.',
    };
  }
  if (status === 401) {
    return { jenis: 'sesi', bisaCobaLagi: false, pesan: 'Sesi berakhir. Masuk kembali untuk melanjutkan.' };
  }
  if (status === 429 || status === 503) {
    const detik = detikDariRetryAfter(bacaHeader(error.response.headers, 'retry-after'));
    return status === 429
      ? { jenis: 'batas_laju', bisaCobaLagi: true, detik, pesan: `Terlalu banyak permintaan. Coba lagi dalam ${detik} detik.` }
      : { jenis: 'sibuk', bisaCobaLagi: true, detik, pesan: `Layanan sedang sibuk. Coba lagi dalam ${detik} detik.` };
  }
  if (!error?.response) {
    return { jenis: 'jaringan', bisaCobaLagi: true, pesan: 'Sambungan terputus. Periksa jaringan, lalu coba lagi.' };
  }
  return { jenis: 'lain', bisaCobaLagi: true, pesan: 'Perangkat ajar belum bisa dimuat. Coba lagi beberapa saat lagi.' };
};
