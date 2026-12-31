// Aturan murni berkas tugas: alamat yang boleh dibuka, sumber satu lampiran, dan pemeriksaan sebelum unggah.
import { adalahJalurUnduhAman, adalahUrlWarisanAman } from '../../../utils/berkas.js';
import { validasiBerkasUnggah } from '../../../utils/galatUnggah.js';

export const BATAS_BERKAS_BYTE = 9_961_472; // 9,5 MiB, sama dengan aplikasi ponsel
export const BATAS_TOTAL_BYTE = 30 * 1024 * 1024;
export const TIPE_DITERIMA = '.pdf,.jpg,.jpeg,.png,.heic,.heif,application/pdf,image/jpeg,image/png,image/heic,image/heif';

/** Tautan hanya dibuka bila http atau https; skema lain (mis. `javascript:`) ditampilkan sebagai teks. */
export function tautanAman(url) {
  try {
    const u = new URL(String(url ?? '').trim());
    return ['http:', 'https:'].includes(u.protocol) ? u.href : null;
  } catch {
    return null;
  }
}

export function sumberLampiran(l, jenisPratinjau = () => null) {
  if (l.link_url) return { id: l.id, nama: l.link_url, ukuran: 0, privat: null, url: tautanAman(l.link_url), pratinjau: null };
  const privat = l.berkas && adalahJalurUnduhAman(l.berkas.unduh) ? l.berkas : null;
  return {
    id: l.id,
    nama: l.file_name || l.berkas?.nama || 'Berkas',
    ukuran: Number(l.file_size ?? l.berkas?.ukuran) || 0,
    privat,
    url: !privat && l.file_url && adalahUrlWarisanAman(l.file_url) ? l.file_url : null,
    pratinjau: privat ? jenisPratinjau(privat.tipe) : null,
  };
}

const sidik = (b) => `${b.name}|${b.size}|${b.lastModified}`;

/**
 * Pilihan lama ditambah berkas yang baru dipilih. Berkas bernama, berukuran, dan berwaktu ubah sama tidak ditambahkan
 * dua kali; namanya dikembalikan di `kembar` supaya guru diberi tahu.
 */
export function gabungPilihan(lama, pilih) {
  const berkas = [...lama];
  const kembar = [];
  const ada = new Set(lama.map(sidik));
  pilih.forEach((b) => {
    if (ada.has(sidik(b))) kembar.push(b.name);
    else {
      ada.add(sidik(b));
      berkas.push(b);
    }
  });
  return { berkas, kembar };
}

/** Pesan galat berkas yang akan diunggah, atau teks kosong. `sudah` = lampiran yang sudah ada di server. */
export function periksaBerkas(berkas, { sudah = 0, maks = 3 } = {}) {
  if (berkas.length === 0) return '';
  if (sudah + berkas.length > maks) return `Lampiran paling banyak ${maks} berkas${sudah ? `, ${sudah} sudah terunggah` : ''}.`;
  const hasil = validasiBerkasUnggah(berkas, {
    formatDiizinkan: ['pdf', 'jpeg', 'png', 'heic'],
    batasGambarByte: BATAS_BERKAS_BYTE,
    batasDokumenByte: BATAS_BERKAS_BYTE,
    batasTotalByte: BATAS_TOTAL_BYTE,
    maksJumlah: maks,
  });
  return hasil.valid ? '' : hasil.pesan;
}
