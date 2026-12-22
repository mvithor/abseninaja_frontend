// Peran yang punya tombol masuk: baris `peran.json` yang rekamannya ada, urutan mengikuti berkas itu.

export const peranTersedia = (daftar, peranBerekaman) => daftar.filter((baris) => peranBerekaman.includes(baris.peran));

/** Nama peran dari kunci `import.meta.glob`, mis. "./rekaman/guru-bk.json" menjadi "guru-bk". */
export const namaDariJalur = (jalur) => jalur.split('/').pop().replace(/\.json$/, '');

/**
 * Cerita PMB ditulis penanam data atas nama admin sekolah. Bila Admin PMB punya rekaman, cerita itu dipindahkan ke
 * perannya, supaya tombol "Admin PMB" punya cerita sendiri.
 */
export const ceritaUntukPeran = (cerita, peranBerekaman) => (Array.isArray(cerita) ? cerita : []).map((c) => (
  peranBerekaman.includes('admin-ppdb') && c?.peran === 'admin-sekolah' && c.jalur?.startsWith('/dashboard/admin-sekolah/ppdb-')
    ? { ...c, peran: 'admin-ppdb' } : c
));
