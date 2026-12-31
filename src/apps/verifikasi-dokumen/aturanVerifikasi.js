// Aturan murni halaman verifikasi dokumen publik (VD-W). Tanpa akses peramban, jaringan, atau React.
// Kontrak: operasional.MD backend bagian 48.6.
//
// Privasi: kode cek hanya dibaca dari fragmen URL sekali, disimpan di memori komponen, dan dikirim sebagai query
// ke API. Tidak masuk judul, atribut DOM, konsol, pesan galat, penyimpanan peramban, atau telemetri.

export const JALUR_VERIFIKASI = '/verifikasi/:nomor';
/** Isian nomor dokumen, untuk pembaca yang memegang kertas tanpa pemindai QR (footer PDF menyebut alamat ini). */
export const JALUR_CARI_VERIFIKASI = '/verifikasi';
export const JUDUL_HALAMAN = 'Verifikasi Dokumen';

export const PESAN = Object.freeze({
  tidakDitemukan: 'Dokumen tidak ditemukan atau kode tidak cocok.',
  sibuk: 'Layanan sedang sibuk. Coba lagi beberapa saat lagi.',
  galatUmum: 'Pemeriksaan belum berhasil. Periksa sambungan internet lalu coba lagi.',
  bentukAsing: 'Jawaban layanan tidak dikenali. Coba lagi beberapa saat lagi.',
  kodeKosong: 'Masukkan kode cek yang tercetak di halaman terakhir PDF.',
  kodeBentuk: 'Kode cek terdiri dari 12 huruf dan angka, misalnya ABCD-EFGH-JKMN.',
  nomorKosong: 'Masukkan nomor dokumen yang tercetak di PDF.',
  nomorBentuk: 'Nomor dokumen belum sesuai. Contoh bentuknya ABN-2026-ABCD-EFGH-JKMN.',
});

export const JEDA_BAWAAN_DETIK = 5;
export const JEDA_MAKS_DETIK = 3600;

// Alfabet kontrak (backend `aturan-dokumen-terbit.js`, operasional.MD 48.4): 31 simbol tanpa I, L, O, 0, 1.
export const ALFABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const POLA_NOMOR = new RegExp(`^ABN-\\d{4}(?:-[${ALFABET}]{4}){3}$`);

/** Nomor dokumen sah menurut kontrak: `ABN-{tahun}-XXXX-XXXX-XXXX`. Selain itu tidak boleh membentuk URL permintaan. */
export const nomorSah = (nomor) => typeof nomor === 'string' && POLA_NOMOR.test(nomor);

// Alfabet kode: 31 simbol (tanpa huruf dan angka yang mudah tertukar). Bentuk lain tetap diteruskan ke server,
// yang menjawab penolakan seragam; web hanya menolak panjang dan karakter di luar huruf dan angka.
const POLA_KODE_MENTAH = /^[A-Z0-9]{12}$/;

/** Huruf besar, tanpa spasi dan tanda hubung. Bukan teks: menghasilkan ''. */
export function normalisasiKode(masukan) {
  if (typeof masukan !== 'string') return '';
  return masukan.normalize('NFKC').toUpperCase().replace(/[\s\-‐-―−]+/g, '');
}

/**
 * Ketikan nomor dokumen menjadi bentuk baku: huruf besar, spasi dan tanda hubung diabaikan lalu disusun ulang.
 * Sah atau tidaknya tetap diputuskan `nomorSah`; yang tidak sah menghasilkan null.
 */
export function normalisasiNomor(masukan) {
  const bagian = /^ABN(\d{4})(.{4})(.{4})(.{4})$/.exec(normalisasiKode(masukan));
  if (!bagian) return null;
  const nomor = `ABN-${bagian.slice(1).join('-')}`;
  return nomorSah(nomor) ? nomor : null;
}

/** `ABCDEFGHJKMN` menjadi `ABCD-EFGH-JKMN`. Selain 12 huruf dan angka: null. */
export function kodeBerstrip(masukan) {
  const bersih = normalisasiKode(masukan);
  if (!POLA_KODE_MENTAH.test(bersih)) return null;
  return `${bersih.slice(0, 4)}-${bersih.slice(4, 8)}-${bersih.slice(8)}`;
}

/** Tampilan ketikan: huruf besar dengan strip 4-4-4 selagi mengetik (maksimal 12 simbol). */
export function formatKetikan(masukan) {
  const bersih = normalisasiKode(masukan).replace(/[^A-Z0-9]/g, '').slice(0, 12);
  return bersih.match(/.{1,4}/g)?.join('-') ?? '';
}

/**
 * Kode dari fragmen `#kode=...`. Tepat satu parameter `kode` yang tidak kosong; ganda, kosong, atau bentuk salah
 * menghasilkan null (halaman lalu meminta kode lewat formulir). Hasilnya sudah berstrip 4-4-4.
 */
export function bacaKodeDariFragmen(hash) {
  if (typeof hash !== 'string' || hash.length < 2 || hash.length > 200) return null;
  const isi = hash.startsWith('#') ? hash.slice(1) : hash;
  const nilai = [];
  for (const bagian of isi.split(PEMISAH_FRAGMEN)) {
    const sama = bagian.indexOf('=');
    if (sama === -1) continue;
    if (bagian.slice(0, sama) !== 'kode') continue;
    let mentah = bagian.slice(sama + 1);
    try {
      mentah = decodeURIComponent(mentah.replace(/\+/g, ' '));
    } catch {
      return null;
    }
    nilai.push(mentah);
  }
  if (nilai.length !== 1) return null;
  return kodeBerstrip(nilai[0]);
}

/** Kode dapat berada di posisi mana pun pada fragmen: `#kode=..`, `#a&kode=..`, `#a#kode=..`, `#a?kode=..`. */
const PEMISAH_FRAGMEN = /[&#?;]/;

/** Apakah fragmen memuat parameter `kode` (isi apa pun). Fragmen lain (mis. `#atas`) bukan tanda tautan baru. */
export function adaParameterKode(hash) {
  // Keberadaan parameter dibedakan dari bentuk sah: panjang berapa pun tetap berarti "ada kode" (yang rusak).
  if (typeof hash !== 'string' || hash.length < 2) return false;
  const isi = hash.startsWith('#') ? hash.slice(1) : hash;
  return isi.split(PEMISAH_FRAGMEN).some((bagian) => bagian.startsWith('kode='));
}

/** Detik tunggu dari `Retry-After`: bilangan detik atau tanggal HTTP. Tak terbaca memakai bawaan; dibatasi 1 sampai 3600. */
export function detikTunggu(mentah, sekarang = Date.now()) {
  if (mentah === null || mentah === undefined) return JEDA_BAWAAN_DETIK;
  const teks = String(mentah).trim();
  if (teks === '') return JEDA_BAWAAN_DETIK;
  let detik;
  if (/^\d+(\.\d+)?$/.test(teks)) {
    detik = Math.ceil(Number(teks));
  } else {
    if (!/[A-Za-z]/.test(teks)) return JEDA_BAWAAN_DETIK;
    const waktu = Date.parse(teks);
    if (Number.isNaN(waktu)) return JEDA_BAWAAN_DETIK;
    detik = Math.ceil((waktu - sekarang) / 1000);
  }
  if (!Number.isFinite(detik)) return JEDA_BAWAAN_DETIK;
  return Math.min(JEDA_MAKS_DETIK, Math.max(1, detik));
}

export const pesanTunggu = (detik) => `Terlalu banyak pemeriksaan. Coba lagi dalam ${detik} detik.`;

const STATUS_DOKUMEN = new Set(['VALID', 'DICABUT']);
const POLA_TANGGAL = /^(\d{4})-(\d{2})-(\d{2})$/;
// ISO 8601 lengkap dengan zona eksplisit (Z atau selisih). Tanggal saja atau waktu tanpa zona ditolak.
const POLA_WAKTU = /^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):([0-5]\d):([0-5]\d)(?:\.\d{1,9})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;

const teks = (nilai, maks = 500) => (typeof nilai === 'string' && nilai.trim() !== '' && nilai.length <= maks ? nilai : null);
const adalahObjek = (nilai) => nilai !== null && typeof nilai === 'object' && !Array.isArray(nilai);

/** Tanggal kalender nyata (30 Februari ditolak). */
function kalenderNyata(tahun, bulan, hari) {
  const t = new Date(Date.UTC(tahun, bulan - 1, hari));
  return t.getUTCFullYear() === tahun && t.getUTCMonth() === bulan - 1 && t.getUTCDate() === hari;
}
const tanggalSah = (nilai) => {
  const c = typeof nilai === 'string' ? POLA_TANGGAL.exec(nilai) : null;
  return c !== null && kalenderNyata(Number(c[1]), Number(c[2]), Number(c[3]));
};
const waktuSah = (nilai) => {
  const c = typeof nilai === 'string' ? POLA_WAKTU.exec(nilai) : null;
  return c !== null && kalenderNyata(Number(c[1]), Number(c[2]), Number(c[3])) && !Number.isNaN(Date.parse(nilai));
};

/**
 * Memvalidasi badan 200 dengan ketat menurut kontrak 48.6. Hanya bidang yang dikenal yang disalin; bidang lain dibuang.
 * Pelanggaran apa pun (tipe salah, tanggal mustahil, periode terbalik, waktu tanpa zona, status asing) menghasilkan null,
 * yang oleh pemanggil menjadi galat tak terduga, bukan lencana sah.
 */
export function bentukDokumen(badan) {
  const d = badan?.data;
  if (!adalahObjek(d) || !STATUS_DOKUMEN.has(d.status)) return null;
  if (!adalahObjek(d.sekolah) || !adalahObjek(d.periode) || !adalahObjek(d.penerbit)) return null;
  const jenis = teks(d.jenis, 100);
  const jenisLabel = teks(d.jenis_label);
  const judul = teks(d.judul, 300);
  const sekolah = teks(d.sekolah.nama);
  const penerbitNama = teks(d.penerbit.nama);
  const { jabatan } = d.penerbit;
  const jabatanSah = jabatan === null || (typeof jabatan === 'string' && jabatan.length <= 200);
  if (!jenis || !jenisLabel || !judul || !sekolah || !penerbitNama || !jabatanSah) return null;
  if (!tanggalSah(d.periode.mulai) || !tanggalSah(d.periode.selesai) || d.periode.mulai > d.periode.selesai) return null;
  if (!waktuSah(d.diterbitkan_pada)) return null;
  return {
    status: d.status,
    jenisLabel,
    judul,
    sekolah,
    periode: { mulai: d.periode.mulai, selesai: d.periode.selesai },
    diterbitkanPada: d.diterbitkan_pada,
    penerbit: { nama: penerbitNama, jabatan: jabatan !== null && jabatan.trim() !== '' ? jabatan : null },
  };
}

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

/** `2026-08-03` menjadi `3 Agustus 2026` (tanpa zona waktu: tanggal kalender sekolah). */
export function formatTanggalIndonesia(iso) {
  const cocok = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '');
  if (!cocok) return '';
  const bulan = BULAN[Number(cocok[2]) - 1];
  return bulan ? `${Number(cocok[3])} ${bulan} ${cocok[1]}` : '';
}

/**
 * Waktu terbit dalam zona perambah pembaca, dengan label zona (mis. `12 Desember 2026, 14.32 WIB`).
 * `zona` dapat dioper untuk uji; bawaannya zona perambah.
 */
export function formatWaktuTerbit(iso, zona) {
  const waktu = new Date(iso);
  if (Number.isNaN(waktu.getTime())) return '';
  const opsi = zona ? { timeZone: zona } : {};
  const bagian = new Intl.DateTimeFormat('id-ID', {
    ...opsi, day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZoneName: 'short',
  }).formatToParts(waktu);
  const ambil = (jenis) => bagian.find((b) => b.type === jenis)?.value ?? '';
  const zonaLabel = ambil('timeZoneName');
  return `${ambil('day')} ${ambil('month')} ${ambil('year')}, ${ambil('hour')}.${ambil('minute')}${zonaLabel ? ` ${zonaLabel}` : ''}`;
}
