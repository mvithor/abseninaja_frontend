// Kop surat sekolah untuk laporan (unduhan PDF dan cetak). Satu permintaan per unduhan atau cetak, dan jawabannya tidak
// disimpan di mana pun, jadi tidak terbawa ke akun lain. Kop hanya pelengkap: gagal, ditolak, atau lambat berarti laporan
// dibuat tanpa kop, tanpa pesan. Tata letaknya mengikuti `PratinjauKop`: logo di kiri, baris di tengah, garis ganda di bawah.
// Berkas ini tidak menyentuh DOM saat diimpor.

export const JALUR_KOP = Object.freeze({
  admin: '/api/v1/admin-sekolah/kop-sekolah',
  pegawai: '/api/v1/presensi-pegawai/kop-sekolah',
  wali: (siswaId) => `/api/v1/wali/anak/${encodeURIComponent(siswaId)}/kop-sekolah`,
});

export const BATAS_KOP_MS = 3000;
const BATAS_GAMBAR_MS = 1500;
const AWALAN_LOGO = /^data:image\/(png|jpeg);base64,/;

/** `null` berarti tanpa kop. Logo selain data PNG atau JPEG dibuang. */
export function rapikanKop(data) {
  const baris = Array.isArray(data?.baris) ? data.baris.filter((t) => typeof t === 'string' && t.trim()) : [];
  const logo = typeof data?.logo === 'string' && AWALAN_LOGO.test(data.logo) ? data.logo : null;
  return baris.length || logo ? { baris, logo } : null;
}

/** Tidak pernah melempar. `klien` adalah axiosInstance (di uji: tiruan). */
export async function ambilKop(klien, jalur, batasMs = BATAS_KOP_MS) {
  const pemutus = new AbortController();
  let jam;
  const habis = new Promise((selesai) => {
    jam = setTimeout(() => { pemutus.abort(); selesai(null); }, batasMs);
  });
  try {
    const jawaban = await Promise.race([klien.get(jalur, { signal: pemutus.signal }), habis]);
    return rapikanKop(jawaban?.data?.data);
  } catch {
    return null;
  } finally {
    clearTimeout(jam);
  }
}

const HURUF_HTML = Object.freeze({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' });
export const amankanHtml = (teks) => String(teks).replace(/[&<>"']/g, (c) => HURUF_HTML[c]);

/** Kop untuk jendela cetak; teks kosong bila tanpa kop. Arah tiap baris mengikuti aksaranya (`dir="auto"`). */
export function htmlKop(kop) {
  if (!kop) return '';
  const logo = kop.logo
    ? `<img src="${amankanHtml(kop.logo)}" alt="Logo sekolah" style="width:56px;height:56px;object-fit:contain;flex-shrink:0">`
    : '';
  const baris = kop.baris.map((t) => `<div dir="auto">${amankanHtml(t)}</div>`).join('');
  return '<div style="display:flex;align-items:center;gap:12px;border-bottom:3px double #000;padding-bottom:12px">'
    + `${logo}<div style="flex:1;min-width:0;text-align:center;overflow-wrap:anywhere">${baris}</div></div>`;
}

/** Menunggu gambar siap dicetak; gambar rusak atau lambat tidak menahan cetak. */
export const siapGambar = (gambar, batasMs = BATAS_GAMBAR_MS) => new Promise((selesai) => {
  if (!gambar?.decode) { selesai(); return; }
  const jam = setTimeout(selesai, batasMs);
  gambar.decode().catch(() => {}).then(() => { clearTimeout(jam); selesai(); });
});

// ─── PDF ─────────────────────────────────────────────────────────────────────
// jsPDF tidak dapat menulis aksara Arab sebagai teks, jadi seluruh kop digambar di canvas peramban (huruf bawaan perangkat)
// lalu ditempel sebagai gambar. Ukuran di bawah dalam milimeter.
const PX_PER_MM = 8;
const SISI_LOGO = 18;
const JARAK_LOGO = 4;
const UKURAN_HURUF = 3.9;
const TINGGI_BARIS = 5.4;
const RUANG_GARIS = 4;
const HURUF_KANAN_KIRI = /^[^\p{L}]*[\p{Script=Arabic}\p{Script=Hebrew}]/u;

const muatGambar = (sumber) => new Promise((selesai) => {
  const gambar = new Image();
  gambar.onload = () => selesai(gambar);
  gambar.onerror = () => selesai(null);
  gambar.src = sumber;
});
const PERAMBAN = Object.freeze({ buatKanvas: () => document.createElement('canvas'), muatGambar });

/** Memecah satu baris kop menurut lebar; kata yang lebih lebar daripada kertas dipotong per huruf. */
function pecahBaris(ukur, teks, lebar) {
  const hasil = [];
  let kini = '';
  teks.split(/\s+/).filter(Boolean).forEach((kata) => {
    const gabung = kini ? `${kini} ${kata}` : kata;
    if (ukur(gabung) <= lebar) { kini = gabung; return; }
    if (kini) hasil.push(kini);
    kini = '';
    Array.from(kata).forEach((huruf) => {
      if (kini && ukur(kini + huruf) > lebar) { hasil.push(kini); kini = ''; }
      kini += huruf;
    });
  });
  if (kini) hasil.push(kini);
  return hasil;
}

/**
 * `baris` pada hasilnya adalah baris kop yang ikut tergambar (dipakai `kopMemuatNama`).
 * @returns {Promise<{dataUrl: string, lebar: number, tinggi: number, baris: string[]}|null>} `null` bila kop tidak dapat digambar
 */
export async function gambarKop(kop, lebarMm, { buatKanvas, muatGambar: muat } = PERAMBAN) {
  if (!kop) return null;
  try {
    const logo = kop.logo ? await muat(kop.logo) : null;
    if (!logo && kop.baris.length === 0) return null;
    const kanvas = buatKanvas();
    const ctx = kanvas.getContext('2d');
    const px = (mm) => Math.round(mm * PX_PER_MM);
    const huruf = `${px(UKURAN_HURUF)}px Helvetica, Arial, sans-serif`;
    const kiri = logo ? px(SISI_LOGO + JARAK_LOGO) : 0;
    const lebarTeks = px(lebarMm) - kiri;
    ctx.font = huruf;
    const baris = kop.baris.flatMap((t) => pecahBaris((s) => ctx.measureText(s).width, t, lebarTeks));
    const tinggiTeks = baris.length * px(TINGGI_BARIS);
    const tinggiIsi = Math.max(tinggiTeks, logo ? px(SISI_LOGO) : 0);
    // Mengubah ukuran canvas mengosongkan pengaturannya, jadi huruf dipasang lagi sesudahnya.
    kanvas.width = px(lebarMm);
    kanvas.height = tinggiIsi + px(RUANG_GARIS);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, kanvas.width, kanvas.height);
    if (logo) {
      const skala = Math.min(px(SISI_LOGO) / logo.width, px(SISI_LOGO) / logo.height);
      const lebar = logo.width * skala;
      const tinggi = logo.height * skala;
      ctx.drawImage(logo, (px(SISI_LOGO) - lebar) / 2, (tinggiIsi - tinggi) / 2, lebar, tinggi);
    }
    ctx.fillStyle = '#000000';
    ctx.font = huruf;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    baris.forEach((teks, i) => {
      ctx.direction = HURUF_KANAN_KIRI.test(teks) ? 'rtl' : 'ltr';
      ctx.fillText(teks, kiri + lebarTeks / 2, (tinggiIsi - tinggiTeks) / 2 + (i + 0.5) * px(TINGGI_BARIS));
    });
    // Garis ganda di bawah kop.
    ctx.fillRect(0, tinggiIsi + px(2), kanvas.width, px(0.3));
    ctx.fillRect(0, tinggiIsi + px(3), kanvas.width, px(0.3));
    return { dataUrl: kanvas.toDataURL('image/png'), lebar: lebarMm, tinggi: kanvas.height / PX_PER_MM, baris: kop.baris };
  } catch {
    return null;
  }
}

// Banding nama sekolah dengan baris kop: aturannya sama dengan `kopMemuatNama` di server (`src/identitas/pdf-kop.js`).
const rapikanBanding = (teks) => String(teks ?? '').normalize('NFC').toLowerCase().replace(/[\p{P}\p{S}]/gu, ' ').replace(/\s+/g, ' ').trim();
const LABEL_NAMA = Object.freeze(['nama sekolah', 'nama satuan pendidikan', 'satuan pendidikan', 'nama madrasah', 'nama lembaga', 'nama instansi']);

/**
 * Apakah kop yang tergambar sudah menyebut nama sekolah: SATU baris sama persis dengan namanya, boleh sesudah membuang satu
 * awalan label. Bukan substring. `kopSurat` adalah hasil `gambarKop`; `false` (termasuk tanpa kop) berarti nama tetap dicetak.
 */
export function kopMemuatNama(kopSurat, namaSekolah) {
  const nama = rapikanBanding(namaSekolah);
  if (!nama) return false;
  return Boolean(kopSurat?.baris.some((baris) => {
    const rapi = rapikanBanding(baris);
    return rapi === nama || LABEL_NAMA.some((label) => rapi === `${label} ${nama}`);
  }));
}

/** Ambil lalu gambar, satu permintaan. Tidak pernah melempar. */
export const ambilKopPdf = async (klien, jalur, lebarMm) => gambarKop(await ambilKop(klien, jalur), lebarMm);

export const tempelKop = (doc, gambar, x, y) => doc.addImage(gambar.dataUrl, 'PNG', x, y, gambar.lebar, gambar.tinggi, undefined, 'FAST');
