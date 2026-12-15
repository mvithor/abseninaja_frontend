// Aturan Bantuan dan Sumber Data (K3-C), murni. Semua teks datang dari GET /bantuan; web tidak menulis definisi sendiri.
// Penyaringan dan sorotan berjalan di klien atas jawaban yang sudah dimuat, tanpa permintaan baru.
import { NAMA_BULAN } from '../agenda-akademik/aturanAgenda.js';
import { tanggalDariWaktu, teksDiperbarui } from './aturanKepalaSekolah.js';

const adalahObjek = (nilai) => nilai !== null && typeof nilai === 'object' && !Array.isArray(nilai);
const teks = (nilai) => (typeof nilai === 'string' && nilai.trim() !== '' ? nilai.trim() : null);

/** "Diperbarui 25 Januari 2027, 11.30 WIB" dari `meta.diperbarui_pada` dan `meta.zona`; tanpa waktu sah null. */
export function diperbaruiBantuan(meta) {
  const jam = teksDiperbarui(meta);
  const tanggal = tanggalDariWaktu(meta?.diperbarui_pada, meta?.zona || 'Asia/Jakarta');
  if (!jam || !tanggal) return null;
  const [tahun, bulan, hari] = tanggal.split('-').map(Number);
  return `Diperbarui ${hari} ${NAMA_BULAN[bulan - 1]} ${tahun}, ${jam.replace(/^Diperbarui /, '')}`;
}

function susunButir(butir, kunciKelompok) {
  if (!adalahObjek(butir) || !teks(butir.judul)) return null;
  const kunci = teks(butir.kunci) ?? teks(butir.judul);
  return {
    id: `${kunciKelompok}-${kunci}`,
    kunci,
    judul: teks(butir.judul),
    arti: teks(butir.arti),
    rumus: teks(butir.rumus),
    sumber: teks(butir.sumber),
    catatan: teks(butir.catatan),
  };
}

/** Jawaban GET /bantuan menjadi kelompok dan butir; butir tanpa judul dibuang, bagian kosong menjadi null. */
export function susunBantuan(respons) {
  const data = respons?.data;
  const daftar = Array.isArray(data?.kelompok) ? data.kelompok : [];
  const kelompok = daftar.filter((k) => adalahObjek(k) && teks(k.kunci)).map((k) => ({
    kunci: teks(k.kunci),
    judul: teks(k.judul) ?? teks(k.kunci),
    deskripsi: teks(k.deskripsi),
    butir: (Array.isArray(k.butir) ? k.butir : []).map((b) => susunButir(b, teks(k.kunci))).filter(Boolean),
  })).filter((k) => k.butir.length > 0);
  return {
    kelompok,
    angka: adalahObjek(data?.angka) ? data.angka : {},
    diperbarui: diperbaruiBantuan(respons?.meta),
  };
}

const cocok = (butir, kata) => `${butir.judul} ${butir.arti ?? ''}`.toLowerCase().includes(kata);

/** Menyaring judul dan arti (tanpa membedakan huruf besar); kelompok tanpa butir yang cocok tidak tampil. */
export function saringBantuan(kelompok, kataKunci) {
  const kata = String(kataKunci ?? '').trim().toLowerCase();
  return kelompok
    .map((k) => ({ ...k, butir: kata ? k.butir.filter((b) => cocok(b, kata)) : k.butir }))
    .filter((k) => k.butir.length > 0);
}

/** Memotong teks menjadi bagian biasa dan bagian yang cocok dengan kata kunci (untuk disorot). */
export function potongSorot(isi, kataKunci) {
  const kata = String(kataKunci ?? '').trim().toLowerCase();
  if (!kata) return [{ teks: isi, cocok: false }];
  const bawah = isi.toLowerCase();
  const hasil = [];
  let dari = 0;
  for (let i = bawah.indexOf(kata); i >= 0; i = bawah.indexOf(kata, dari)) {
    if (i > dari) hasil.push({ teks: isi.slice(dari, i), cocok: false });
    hasil.push({ teks: isi.slice(i, i + kata.length), cocok: true });
    dari = i + kata.length;
  }
  if (dari < isi.length) hasil.push({ teks: isi.slice(dari), cocok: false });
  return hasil;
}
