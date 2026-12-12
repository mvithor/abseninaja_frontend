// Penyusun murni menu sidebar menurut data sekolah di sesi (nama jabatan kepala dan fitur aktif).
// Dipakai SidebarItems untuk setiap portal, jadi aturannya diuji di sini tanpa merender sidebar.
import { LABEL_KEPALA_SEKOLAH, adaFiturAktif } from '../../../../utils/sekolahSesi.js';

/**
 * Menyaring menu secara rekursif: item bertanda `requiredFiturAktif: '<kunci>'` hanya tampil bila `fiturAktif`
 * (larik kunci dari sesi) memuat kunci itu. `fiturAktif` null, kosong, atau bukan larik berarti semua item bertanda
 * disembunyikan. Induk yang semua anaknya tersaring ikut dibuang. Item tanpa tanda tidak disentuh.
 * Hanya mengatur tampilan menu; rute tetap dapat dibuka dan server memutuskan akses.
 */
export function saringMenuFiturAktif(menu, fiturAktif) {
  if (!Array.isArray(menu)) return [];
  const hasil = [];
  menu.forEach((item) => {
    if (item?.requiredFiturAktif && !adaFiturAktif(fiturAktif, item.requiredFiturAktif)) return;
    if (Array.isArray(item?.children)) {
      const anak = saringMenuFiturAktif(item.children, fiturAktif);
      if (anak.length === 0) return;
      hasil.push(anak.length === item.children.length ? item : { ...item, children: anak });
      return;
    }
    hasil.push(item);
  });
  return hasil;
}

/**
 * Subjudul bertanda `jabatanKepala: true` memakai label jabatan menurut bentuk pendidikan
 * (mis. "Dashboard Kepala Sekolah" menjadi "Dashboard Kepala Madrasah"). Item lain dikembalikan apa adanya.
 */
export function terapkanLabelJabatanKepala(menu, labelJabatan) {
  if (!Array.isArray(menu)) return [];
  return menu.map((item) => (
    item?.jabatanKepala === true && typeof item.subheader === 'string'
      ? { ...item, subheader: item.subheader.replace(LABEL_KEPALA_SEKOLAH, labelJabatan) }
      : item
  ));
}

/** Gabungan kedua aturan di atas untuk satu daftar menu portal. */
export function susunMenuSekolah(menu, { fiturAktif, labelJabatan = LABEL_KEPALA_SEKOLAH } = {}) {
  return saringMenuFiturAktif(terapkanLabelJabatanKepala(menu, labelJabatan), fiturAktif);
}
