// Daftar layar satu akun, diturunkan dari konfigurasi menu web (diisi modul asli oleh menuPeramban.js). Murni.

/**
 * Halaman yang dibuka lewat tombol atau kartu, bukan menu, jadi tidak ada di konfigurasi menu. Tautan lain ditemukan
 * sendiri saat menjelajah.
 */
export const TAMBAHAN = {
  guru: [
    ['Isi absensi', '/dashboard/guru-sekolah/isi-absensi'],
    ['Riwayat jurnal', '/dashboard/guru-sekolah/riwayat-jurnal'],
    ['Notifikasi', '/dashboard/guru-sekolah/notifikasi'],
    ['Piket', '/dashboard/guru-sekolah/piket'],
    ['Buat tugas', '/dashboard/guru-sekolah/tugas/form'],
    ['Buat penilaian', '/dashboard/guru-sekolah/penilaian/buat'],
  ],
  'guru-bk': [['Catat penanganan', '/dashboard/guru-bk/jurnal/tambah']],
  'guru-arsip': [['Notifikasi', '/dashboard/guru-arsip/notifikasi']],
  wali: [
    ['Notifikasi', '/dashboard/wali/notifikasi'],
    ['Profil', '/dashboard/wali/profil'],
  ],
};

/** Butir menu yang punya halaman (href '#' dan induk tanpa href dilewati), sampai tingkat mana pun. */
export function ratakanMenu(menu, portal, jejak = []) {
  return (menu || []).flatMap((item) => {
    if (!item || item.navlabel) return [];
    const judul = [...jejak, item.title || item.label || ''];
    const sendiri = String(item.href || item.path || '').startsWith('/dashboard')
      ? [{ portal, judul: judul.filter(Boolean).join(' > '), jalur: item.href || item.path }]
      : [];
    return [...sendiri, ...ratakanMenu(item.children, portal, judul)];
  });
}

export function susunLayar({ portals, menuByPortal, susun, menuWali, menuLad = [], bolehLad = false }) {
  const layar = [];
  for (const p of portals) {
    const menu = p.key === 'wali' ? menuWali : susun(p.key, menuByPortal[p.key] || []);
    layar.push({ portal: p.key, judul: p.label, jalur: p.path }, ...ratakanMenu(menu, p.key));
    for (const [judul, jalur] of TAMBAHAN[p.key] || []) layar.push({ portal: p.key, judul, jalur });
  }
  if (bolehLad && !portals.some((p) => p.key === 'guru-lad')) layar.push(...ratakanMenu(menuLad, 'guru-lad'));
  const unik = new Map();
  for (const l of layar) if (!unik.has(l.jalur)) unik.set(l.jalur, l);
  return [...unik.values()];
}

/** Profil yang dijelajahi penuh; data murid lain di daftar Perlu Perhatian direkam lewat `wajib.mjs`. */
const MAKS_PROFIL_BK = 3;

/**
 * Layar yang alamatnya dibentuk dari data: tiap sesi mengajar hari ini (absensi dan jurnal disimulasikan di demo),
 * kehadiran tiap anak wali, dan profil murid yang perlu perhatian di portal BK.
 */
export function layarTurunan(jawaban) {
  const daftar = (pola) => jawaban
    .filter((j) => j.status === 200 && pola.test(j.jalur) && Array.isArray(j.data?.data))
    .flatMap((j) => j.data.data);
  const sesi = daftar(/\/guru\/jadwal-hari-ini$/)
    .filter((blok) => blok?.id !== undefined && blok?.id !== null)
    .map((blok) => ({
      portal: 'guru',
      judul: `Sesi ${blok.id}`,
      jalur: `/dashboard/guru-sekolah/isi-absensi?sesi=${encodeURIComponent(blok.id)}`,
    }));
  const anak = [...new Set(daftar(/\/profile\/nama-anak$/).map((a) => a?.siswa_id).filter(Boolean))]
    .map((id) => ({ portal: 'wali', judul: `Kehadiran anak ${id}`, jalur: `/dashboard/wali/kehadiran?anak=${encodeURIComponent(id)}` }));
  const profil = [...new Set(jawaban
    .filter((j) => j.status === 200 && /\/guru-bk\/perlu-perhatian$/.test(j.jalur))
    .flatMap((j) => j.data?.data?.murid ?? [])
    .map((m) => m?.siswa_id)
    .filter(Boolean))]
    .slice(0, MAKS_PROFIL_BK)
    .flatMap((id) => {
      const jalur = `/dashboard/guru-bk/murid/${encodeURIComponent(id)}`;
      return [
        { portal: 'guru-bk', judul: `Profil murid ${id}`, jalur },
        { portal: 'guru-bk', judul: `Riwayat penanganan ${id}`, jalur: `${jalur}?tab=riwayat` },
      ];
    });
  return [...sesi, ...anak, ...profil];
}
