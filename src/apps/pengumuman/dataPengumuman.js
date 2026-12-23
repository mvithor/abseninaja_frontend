// Pengumuman sekolah untuk pembaca web (wali dan guru). Tanpa React dan axios supaya bisa dites dengan `node --test`.
// Kontrak: daftar `{ data: [{ id, judul, ringkas, terkirim_at, dibaca_at }], meta }`, rincian
// `{ data: { id, judul, isi, terkirim_at, dibaca_at, sekolah_nama } }`. Membuka rincian menandai dibaca di server.

export const URL_PENGUMUMAN = { wali: '/api/v1/wali/pengumuman', guru: '/api/v1/guru/pengumuman' };
export const HALAMAN_PENGUMUMAN = { wali: '/dashboard/wali/pengumuman', guru: '/dashboard/guru-sekolah/pengumuman' };

// Pengumuman guru disaring sekolah sesi, jadi sekolahnya bagian dari kunci. Wali lintas sekolah: tanpa sekolah.
export const kunciPengumuman = (peran, userId, sekolahId) => ['pengumuman', peran, userId, peran === 'guru' ? (sekolahId ?? null) : null];

const PER_HALAMAN_BAWAAN = 20;

export const petakanDaftar = (body) => {
  if (!Array.isArray(body?.data)) throw new Error('Bentuk daftar pengumuman tidak dikenali');
  const meta = body.meta || {};
  const perHalaman = meta.per_halaman || PER_HALAMAN_BAWAAN;
  const total = meta.total ?? body.data.length;
  return {
    butir: body.data.map((b) => ({
      id: b.id,
      judul: b.judul || '',
      ringkas: b.ringkas || '',
      terkirimAt: b.terkirim_at || null,
      belumDibaca: !b.dibaca_at,
    })),
    total,
    jumlahHalaman: Math.max(1, Math.ceil(total / perHalaman)),
  };
};

export const petakanRincian = (body) => {
  const d = body?.data;
  if (!d?.id) throw new Error('Bentuk rincian pengumuman tidak dikenali');
  return {
    id: d.id,
    judul: d.judul || '',
    isi: d.isi || '',
    terkirimAt: d.terkirim_at || null,
    sekolahNama: d.sekolah_nama || '',
  };
};

/** Rute belum dipasang di server, atau pengumuman bukan (lagi) hak akun ini. */
export const tidakTersedia = (err) => err?.response?.status === 404;

/** Server menyatakan akun ini tidak (lagi) boleh membaca: salinan di cache tidak boleh tetap tampil. */
export const aksesTertutup = (err) => [403, 404].includes(err?.response?.status);

/** Penanda belum dibaca di daftar yang sudah tersimpan di cache, sesudah rinciannya dibuka. */
export const tandaiDibacaDiDaftar = (daftar, id) =>
  daftar?.butir ? { ...daftar, butir: daftar.butir.map((b) => (b.id === id ? { ...b, belumDibaca: false } : b)) } : daftar;

/** Butir notifikasi web wali yang memuat `info_id` membuka rincian pengumumannya; selain itu null. */
export const tautanPengumuman = (notif) => {
  const id = String(notif?.info_id ?? '').trim();
  // `.` dan `..` lolos encodeURIComponent dan akan dibaca router sebagai perpindahan path.
  return id && id !== '.' && id !== '..' ? `${HALAMAN_PENGUMUMAN.wali}/${encodeURIComponent(id)}` : null;
};
