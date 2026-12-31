// Penyusun murni menu sidebar menurut data sekolah di sesi (nama jabatan kepala dan fitur aktif).
// Dipakai SidebarItems untuk setiap portal, jadi aturannya diuji di sini tanpa merender sidebar.
import { LABEL_KEPALA_SEKOLAH, adaFiturAktif } from '../../../../utils/sekolahSesi.js';
import { susunMenuAdminSekolah } from './menuWhatsapp.js';
import { LAYAR_WAKA_SIAP } from '../../../../portals/aksesLayar.js';

/**
 * Menyaring menu secara rekursif: item bertanda `requiredFiturAktif: '<kunci>'` hanya tampil bila `fiturAktif`
 * (larik kunci dari sesi) memuat kunci itu. `fiturAktif` null, kosong, atau bukan larik berarti semua item bertanda
 * disembunyikan (SidebarItems memberi null bila larik fitur tidak diketahui, sama dengan server lama). Induk yang semua anaknya tersaring ikut dibuang. Item tanpa tanda tidak disentuh.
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
      // Objek asli dipakai ulang hanya bila SETIAP anak sama (rujukan), bukan sekadar jumlahnya: cucu yang tersaring di
      // tingkat bawah membuat anak berganti objek dan induknya ikut diganti.
      const takBerubah = anak.length === item.children.length && anak.every((a, i) => a === item.children[i]);
      hasil.push(takBerubah ? item : { ...item, children: anak });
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

/**
 * Butir `layarWaka` (layar Admin Sekolah di portal Waka) hanya tampil bila server mendukung (`didukung`), layarnya sudah
 * dibuka, dan untuk jurusan fiturnya aktif. Induk dan subjudul kelompok yang jadi kosong ikut dibuang. Tanpa keterangan
 * apa pun hasilnya menu Waka tanpa satu pun layar bersama.
 */
export function saringMenuWaka(menu, { didukung = false, jurusan = false, siap = LAYAR_WAKA_SIAP } = {}) {
  const boleh = (layar) => didukung && siap.includes(layar) && (layar !== 'jurusan' || jurusan);
  const saring = (daftar) => daftar.flatMap((item) => {
    if (item.layarWaka && !boleh(item.layarWaka)) return [];
    if (!item.children) return [item];
    const children = saring(item.children);
    if (children.length === 0) return [];
    const takBerubah = children.length === item.children.length && children.every((a, i) => a === item.children[i]);
    return [takBerubah ? item : { ...item, children }];
  });
  const tersisa = saring(Array.isArray(menu) ? menu : []);
  return tersisa.filter((item, i) => !item.kelompokWaka || Boolean(tersisa[i + 1] && !tersisa[i + 1].subheader));
}

/**
 * Butir bertanda `kantin` mengikuti mode kantin akun (apps/kantin-gerbang): 'aktif' semua tampil, 'riwayat' hanya butir
 * `kantin: 'riwayat'`, selain itu tidak satu pun. Induk yang semua anaknya tersaring ikut dibuang.
 */
export function saringMenuKantin(menu, mode) {
  if (!Array.isArray(menu)) return [];
  return menu.flatMap((item) => {
    if (item?.kantin && mode !== 'aktif' && !(mode === 'riwayat' && item.kantin === 'riwayat')) return [];
    if (!Array.isArray(item?.children)) return [item];
    const children = saringMenuKantin(item.children, mode);
    if (children.length === 0) return [];
    const takBerubah = children.length === item.children.length && children.every((a, i) => a === item.children[i]);
    return [takBerubah ? item : { ...item, children }];
  });
}

/**
 * Menu satu portal untuk sidebar. Portal admin sekolah lebih dulu disaring status fitur jurusan dan WhatsApp
 * (`susunMenuAdminSekolah`); semua portal lalu disusun menurut data sekolah di sesi (`susunMenuSekolah`).
 * `SidebarItems` memakai fungsi ini untuk setiap portal, jadi hasil akhir yang diteruskan ke sidebar diuji di sini.
 */
export function susunMenuPortal(kunciPortal, menuPortal, {
  fiturEnabledMap = {}, whatsappNonaktif = false, fiturAktif, labelJabatan, aksesWaka,
  kantin = adaFiturAktif(fiturAktif, 'kantin') ? 'aktif' : 'mati',
} = {}) {
  const dataSekolah = { fiturAktif, labelJabatan };
  // Hanya butir bertanda `kantin` (admin sekolah dan admin kantin) yang terpengaruh.
  const menu = saringMenuKantin(menuPortal, kantin);
  if (kunciPortal === 'admin-sekolah') {
    return susunMenuSekolah(susunMenuAdminSekolah(menu, { fiturEnabledMap, whatsappNonaktif }), dataSekolah);
  }
  if (kunciPortal === 'waka-kurikulum') return susunMenuSekolah(saringMenuWaka(menu, aksesWaka), dataSekolah);
  return susunMenuSekolah(menu, dataSekolah);
}
