// Draf dan Finalisasi Perangkat Ajar guru (operasional.MD 28.15). Murni: bentuk badan, pilihan dokumen, dan pesan galat.

export const HEADER_FITUR = Object.freeze({ 'x-client-features': 'perangkat-ajar-finalisasi-v1' });

const JUMLAH_KOSONG = Object.freeze({ siap: 0, terkunci: 0, belum_diunggah: 0, peringatan: 0 });

export const bacaFinalisasi = (badan) => {
  const d = badan?.data;
  return {
    semester: d?.semester ?? null,
    bisaDitulis: Boolean(d?.semester?.bisa_ditulis),
    siap: Array.isArray(d?.siap) ? d.siap : [],
    terkunci: Array.isArray(d?.terkunci) ? d.terkunci : [],
    belumDiunggah: Array.isArray(d?.belum_diunggah) ? d.belum_diunggah : [],
    jumlah: { ...JUMLAH_KOSONG, ...(d?.jumlah || {}) },
  };
};

/** Semua dokumen siap tercentang bawaan; `dilepas` berisi dokumen_id yang dicabut guru dan tetap menjadi draf. */
export const dipilihDari = (siap, dilepas) => siap
  .filter((butir) => !dilepas.has(butir.dokumen_id))
  .map(({ dokumen_id: dokumenId, versi }) => ({ dokumen_id: dokumenId, versi }));

export const susunBadanFinalisasi = (semesterId, dipilih) => ({
  semester_ajaran_id: semesterId, sudah_diperiksa: true, dokumen: dipilih,
});

const PESAN_KODE = Object.freeze({
  FINALISASI_BERUBAH: 'Ada dokumen yang berubah sejak daftar dimuat. Daftar dimuat ulang, periksa lagi sebelum mengirim.',
  SEMESTER_ARSIP: 'Semester ini sudah diarsipkan, jadi dokumen tidak bisa dikirim lagi.',
  UNGGAHAN_TERKUNCI: 'Ada dokumen yang terkunci karena tenggat sudah lewat. Daftar dimuat ulang.',
  PERNYATAAN_WAJIB: 'Centang pernyataan bahwa dokumen sudah diperiksa sebelum mengirim.',
});
const PESAN_STATUS = Object.freeze({
  401: 'Sesi berakhir. Masuk kembali, lalu coba lagi.',
  403: 'Akun ini tidak memiliki akses ke Perangkat Ajar guru.',
  404: 'Dokumen atau semester tidak ditemukan. Daftar dimuat ulang.',
  429: 'Terlalu banyak permintaan. Tunggu beberapa saat, lalu coba lagi.',
  503: 'Layanan sedang sibuk. Coba lagi beberapa saat lagi.',
});

export const jelaskanGalatFinalisasi = (error) => {
  const status = error?.response?.status;
  const kode = error?.response?.data?.kode;
  const pesan = PESAN_KODE[kode] || PESAN_STATUS[status]
    || (status >= 500 ? 'Layanan belum tersedia. Coba lagi beberapa saat lagi.' : error?.response?.data?.msg)
    || 'Permintaan gagal. Periksa koneksi, lalu coba lagi.';
  return { pesan, muatUlang: status === 409 || status === 404, status, kode };
};
