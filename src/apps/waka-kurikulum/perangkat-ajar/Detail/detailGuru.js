// Aturan murni halaman rincian guru: penugasan di kolom kiri dan antrean dokumen per status di kolom kanan.
import { STATUS_PERANGKAT } from '../../../../components/perangkat-ajar/perangkatAjarConfig.js';
import { HURUF_STATUS } from '../List/hurufStatus.js';

/** Status tak dikenal diperlakukan sebagai belum diunggah, sama dengan rupa labelnya. */
export const hurufDokumen = (dok) => HURUF_STATUS[dok?.status] ?? 'B';

export const GRUP_ANTREAN = Object.freeze([
  { huruf: 'M', judul: 'Menunggu validasi', ket: 'Periksa dokumen, lalu setujui atau kembalikan ke guru.' },
  { huruf: 'R', judul: 'Perlu revisi', ket: 'Sudah dikembalikan ke guru, menunggu unggahan baru.' },
  { huruf: 'B', judul: 'Belum diunggah', ket: 'Guru belum mengunggah dokumen ini.' },
  { huruf: 'D', judul: 'Disetujui', ket: 'Sudah divalidasi, tidak perlu tindakan.' },
]);

/** Ringkasan satu penugasan untuk tombol di kolom kiri. */
export const ringkasPenugasan = (penugasan) => {
  const huruf = (penugasan?.dokumen || []).map(hurufDokumen);
  return { huruf, total: huruf.length, ada: huruf.filter((h) => h !== 'B').length };
};

/** Kelompok dokumen per status; tiap butir `{ penugasan, dok }`. Kelompok kosong tidak ikut. */
export const susunAntrean = (penugasanList) => {
  const butir = penugasanList.flatMap((penugasan) => (penugasan.dokumen || []).map((dok) => ({ penugasan, dok })));
  return GRUP_ANTREAN
    .map((grup) => ({ ...grup, butir: butir.filter((b) => hurufDokumen(b.dok) === grup.huruf) }))
    .filter((grup) => grup.butir.length > 0);
};

export const perluTindakan = (penugasanList) => penugasanList.some(
  (p) => (p.dokumen || []).some((d) => d.status !== STATUS_PERANGKAT.DISETUJUI),
);

export const cariDokumen = (detail, dokumenId) => {
  for (const penugasan of detail?.penugasan || []) {
    const dokumen = penugasan.dokumen?.find((d) => d.id === dokumenId);
    if (dokumen) return { penugasan, dokumen };
  }
  return null;
};
