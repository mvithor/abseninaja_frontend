import { tautanPengumuman } from 'src/apps/pengumuman/dataPengumuman';
import { URL_WALI } from 'src/apps/wali/navWali';

// Skema deeplink belum disepakati (PRD §9 Q8). Yang dikenali: pengumuman, .../tugas/<id>, dan .../prestasi/<id>.
export const tujuanNotifikasi = (n) => {
  const pengumuman = tautanPengumuman(n);
  if (pengumuman) return pengumuman;
  const m = /\/(tugas|prestasi)\/([^/?#]+)/.exec(String(n?.deeplink || ''));
  return m ? `${URL_WALI}/${m[1]}/${m[2]}` : null;
};
