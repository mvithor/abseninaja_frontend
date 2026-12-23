// Pemulihan fokus papan ketik sesudah dialog bertumpuk (agenda lalu alasan tanggal lampau) tertutup bersamaan.
// Jebakan fokus dialog bawah mencoba memulihkan fokus ke tombol di dalam dialog atas yang sudah terlepas,
// sehingga fokus jatuh ke body; pemicu aslinya dicatat di sini lalu difokuskan ulang.

/**
 * Elemen yang layak dicatat sebagai pemicu: bukan body dan bukan elemen di dalam dialog (pemicu pertama
 * dipertahankan ketika satu dialog membuka dialog lain).
 */
export function pemicuYangDicatat(elemen) {
  if (!elemen || typeof elemen.focus !== 'function') return null;
  if (elemen.tagName === 'BODY') return null;
  if (elemen.closest?.('[role="dialog"]')) return null;
  return elemen;
}

/** Elemen nonaktif (`disabled` atau `aria-disabled`) tidak dapat menerima fokus; memanggil `focus()` padanya tidak berbuat apa-apa. */
export function elemenNonaktif(elemen) {
  if (!elemen) return false;
  if (elemen.disabled === true) return true;
  const atribut = elemen.getAttribute?.('disabled');
  if (atribut !== null && atribut !== undefined) return true;
  return elemen.getAttribute?.('aria-disabled') === 'true';
}

/**
 * Memfokuskan pemicu bila masih ada di dokumen. Bila pemicu sudah lepas (baris terhapus atau pindah keluar rentang
 * sesudah muat ulang), mencoba setiap `cadangan` berurutan; tiap cadangan berupa elemen atau fungsi yang mengembalikan
 * elemen (dihitung saat dibutuhkan, sesudah hasil terbaru dirender). Mengembalikan true bila fokus dipindahkan.
 */
export function pulihkanFokus(elemen, ...cadangan) {
  const dapatDifokus = (el) => Boolean(el) && el.isConnected && typeof el.focus === 'function' && !elemenNonaktif(el);
  if (dapatDifokus(elemen)) {
    elemen.focus();
    return true;
  }
  for (const calon of cadangan) {
    const el = typeof calon === 'function' ? calon() : calon;
    if (dapatDifokus(el)) {
      el.focus();
      return true;
    }
  }
  return false;
}

/**
 * Penanda letak sebuah tombol aksi dalam baris tabel: urutan barisnya (`data-baris-agenda`) dan jenis aksinya
 * (`data-aksi`). Dicatat sebelum dialog dibuka, dipakai mencari tombol sejenis di baris berikutnya bila barisnya lenyap.
 * `null` bila elemen bukan tombol baris.
 */
export function penandaBaris(elemen) {
  const baris = elemen?.closest?.('[data-baris-agenda]');
  if (!baris?.parentNode) return null;
  const saudara = [...baris.parentNode.childNodes].filter((n) => n.nodeType === 1 && n.hasAttribute?.('data-baris-agenda'));
  const indeks = saudara.indexOf(baris);
  if (indeks < 0) return null;
  return { indeks, aksi: elemen.getAttribute?.('data-aksi') ?? null };
}

/**
 * Tujuan cadangan fokus sesudah baris pemicu lenyap: tombol sejenis pada baris yang kini menempati urutan yang sama
 * ("baris berikutnya"; baris terakhir bila urutannya melewati ujung). Tanpa baris tersisa, atau tombolnya masih nonaktif,
 * `judul` (judul daftar yang dapat difokuskan lewat kode). Mengembalikan elemen atau null.
 */
export function cadanganFokusBaris(wadah, penanda, judul) {
  const semua = wadah?.querySelectorAll?.('[data-baris-agenda]') ?? [];
  const baris = [...semua];
  if (baris.length > 0 && penanda) {
    const tujuan = baris[Math.min(Math.max(penanda.indeks, 0), baris.length - 1)];
    const tombol = (penanda.aksi && tujuan.querySelector(`[data-aksi="${penanda.aksi}"]`)) || tujuan.querySelector('[data-aksi]');
    // Tombol yang masih nonaktif (mis. mutasi masih berjalan) tidak dapat difokuskan: pakai judul daftar.
    if (tombol && !elemenNonaktif(tombol)) return tombol;
  }
  return judul ?? null;
}

/** Fokus tidak berada pada elemen yang sah: kosong, <body>, atau elemen yang sudah lepas dari dokumen. */
export function fokusTerlepas(dokumen) {
  const aktif = dokumen?.activeElement;
  return !aktif || aktif === dokumen.body || aktif.tagName === 'BODY' || aktif.isConnected === false;
}
