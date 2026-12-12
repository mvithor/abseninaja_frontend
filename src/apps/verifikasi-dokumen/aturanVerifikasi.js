// Aturan murni halaman verifikasi dokumen publik (VD-W). Tanpa akses peramban, jaringan, atau React.
// Kontrak: operasional.MD backend bagian 48.6.
//
// Privasi: kode cek hanya dibaca dari fragmen URL sekali, disimpan di memori komponen, dan dikirim sebagai query
// ke API. Tidak masuk judul, atribut DOM, konsol, pesan galat, penyimpanan peramban, atau telemetri.

export const JALUR_VERIFIKASI = '/verifikasi/:nomor';
export const JUDUL_HALAMAN = 'Verifikasi Dokumen';

export const PESAN = Object.freeze({
  tidakDitemukan: 'Dokumen tidak ditemukan atau kode tidak cocok.',
  sibuk: 'Layanan sedang sibuk. Coba lagi beberapa saat lagi.',
  galatUmum: 'Pemeriksaan belum berhasil. Periksa sambungan internet lalu coba lagi.',
  bentukAsing: 'Jawaban layanan tidak dikenali. Coba lagi beberapa saat lagi.',
  kodeKosong: 'Masukkan kode cek yang tercetak di halaman terakhir PDF.',
  kodeBentuk: 'Kode cek terdiri dari 12 huruf dan angka, misalnya ABCD-EFGH-JKMN.',
});

export const JEDA_BAWAAN_DETIK = 5;
export const JEDA_MAKS_DETIK = 3600;

// Alfabet kode: 31 simbol (tanpa huruf dan angka yang mudah tertukar). Bentuk lain tetap diteruskan ke server,
// yang menjawab penolakan seragam; web hanya menolak panjang dan karakter di luar huruf dan angka.
const POLA_KODE_MENTAH = /^[A-Z0-9]{12}$/;

/** Huruf besar, tanpa spasi dan tanda hubung. Bukan teks: menghasilkan ''. */
export function normalisasiKode(masukan) {
  if (typeof masukan !== 'string') return '';
  return masukan.normalize('NFKC').toUpperCase().replace(/[\s\-‐-―−]+/g, '');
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
  for (const bagian of isi.split('&')) {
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
const POLA_TANGGAL = /^\d{4}-\d{2}-\d{2}$/;
const teks = (nilai, maks = 500) => (typeof nilai === 'string' && nilai.trim() !== '' && nilai.length <= maks ? nilai : null);

/**
 * Memvalidasi badan 200. Hanya bidang yang dikenal yang disalin; bidang lain dibuang. Bentuk rusak: null.
 * React meloloskan teks, jadi nilai tidak diubah selain dipangkas ke bidang yang diizinkan.
 */
export function bentukDokumen(badan) {
  const d = badan?.data;
  if (d === null || typeof d !== 'object' || Array.isArray(d)) return null;
  if (!STATUS_DOKUMEN.has(d.status)) return null;
  const jenisLabel = teks(d.jenis_label);
  const judul = teks(d.judul, 300);
  const sekolah = teks(d.sekolah?.nama);
  const penerbitNama = teks(d.penerbit?.nama);
  const mulai = typeof d.periode?.mulai === 'string' && POLA_TANGGAL.test(d.periode.mulai) ? d.periode.mulai : null;
  const selesai = typeof d.periode?.selesai === 'string' && POLA_TANGGAL.test(d.periode.selesai) ? d.periode.selesai : null;
  const terbit = typeof d.diterbitkan_pada === 'string' && !Number.isNaN(Date.parse(d.diterbitkan_pada)) ? d.diterbitkan_pada : null;
  if (!jenisLabel || !judul || !sekolah || !penerbitNama || !mulai || !selesai || !terbit) return null;
  return {
    status: d.status,
    jenisLabel,
    judul,
    sekolah,
    periode: { mulai, selesai },
    diterbitkanPada: terbit,
    penerbit: { nama: penerbitNama, jabatan: teks(d.penerbit?.jabatan, 200) },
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
