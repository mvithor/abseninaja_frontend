// Hapus mata pelajaran kelas (offering) dan hapus pengampu bersaing kunci dengan sinkron LAD. Yang kalah dijawab 409
// `SEDANG_DIPROSES` dan tidak ada yang terhapus (operasional.MD 28.5), jadi admin cukup mengulang sesudah jeda.

export const PESAN_HAPUS_SEDANG_DIPROSES = 'Data sedang diproses, jadi belum ada yang dihapus. Coba lagi beberapa detik lagi.';

export const sedangDiproses = (galat) => (
  galat?.response?.status === 409 && galat.response.data?.kode === 'SEDANG_DIPROSES'
);
