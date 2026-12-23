// Fungsi murni kalender Bulan Agenda Akademik (admin sekolah): rentang kisi, pembentukan batang, penanda sel,
// ikon dan warna per sifat. Tanpa React dan tanpa axios. Tanggal data selalu 'YYYY-MM-DD' zona sekolah;
// objek Date hanya dibuat di batas react-big-calendar (00:00 lokal, dibaca lewat komponen lokal).

import {
  JUDUL_AGENDA_CADANGAN, adalahYMD, formatRentang, formatTanggal, gantiJenis, geserHari, isianAgenda, judulAgendaTampil,
  labelJenis, selisihHari, teksJamPulang,
} from '../../../agenda-akademik/aturanAgenda.js';
import { tanggalKeYMD, ymdKeTanggal } from '../../../../components/forms/pemilih/formatPemilih.js';

/** Paling banyak enam pekan penuh. Server menerima sampai 400 hari, jadi satu panggilan per rentang cukup. */
export const HARI_KISI_MAKS = 42;

export const SUMBER = Object.freeze({
  AGENDA: 'AGENDA',
  LAMA: 'HARI_KHUSUS_LAMA',
  LIBUR_NASIONAL: 'LIBUR_NASIONAL',
  POLA_MINGGUAN: 'POLA_MINGGUAN',
  BAWAAN: 'BAWAAN',
  SEMESTER: 'SEMESTER',
});

export const JENIS_BATANG = Object.freeze({
  AGENDA: 'AGENDA',
  LIBUR_NASIONAL: 'LIBUR_NASIONAL',
  LAMA: 'HARI_KHUSUS_LAMA',
});

// Nama ikon Tabler dan nama warna palet per sifat hari. Ikon dipetakan ke komponen di lapisan tampilan.
const TAMPILAN_SIFAT = Object.freeze({
  LIBUR: { ikon: 'IconCalendarOff', warna: 'error' },
  MASUK_KBM: { ikon: 'IconBook', warna: 'success' },
  MASUK_NON_KBM: { ikon: 'IconCalendarEvent', warna: 'warning' },
  PULANG_CEPAT: { ikon: 'IconClock', warna: 'info' },
});

const TAMPILAN_LAMA = Object.freeze({ ikon: 'IconClock', warna: 'info' });

/** Sifat tak dikenal diperlakukan seperti pulang cepat (data lama): informatif, tidak mengejutkan. */
export const tampilanSifat = (sifat) => TAMPILAN_SIFAT[sifat] ?? TAMPILAN_SIFAT.PULANG_CEPAT;

/** Hanya masuk tanpa pelajaran memakai garis kuning: amber utama tidak terbaca (1,71:1) sebagai ikon. */
export const warnaIkon = (warna) => (warna === 'warning' ? 'warning.garis' : `${warna}.main`);

/** 0 untuk Senin sampai 6 untuk Minggu. */
export const hariPekan = (ymd) => (new Date(`${ymd}T00:00:00Z`).getUTCDay() + 6) % 7;

/** Kisi yang digambar react-big-calendar: Senin pekan pertama sampai Minggu pekan terakhir bulan itu. */
export function rentangKisi(bulan) {
  const awal = `${bulan}-01`;
  const [tahun, nomor] = bulan.split('-').map(Number);
  const akhir = new Date(Date.UTC(tahun, nomor, 0)).toISOString().slice(0, 10);
  const dari = geserHari(awal, -hariPekan(awal));
  const sampai = geserHari(akhir, 6 - hariPekan(akhir));
  return { dari, sampai };
}

/**
 * Format tanggal react-big-calendar: nomor tanpa nol di depan ('1', bukan '01'). Nama hari penuh ('Senin') pada lebar
 * besar, singkatan ('Sen') pada lebar sempit agar kepala kolom tidak terpotong ("Sel...", "Ka...").
 */
export const formatKisi = (sempit = false) => ({ dateFormat: 'd', weekdayFormat: sempit ? 'EEE' : 'EEEE' });

/** 'YYYY-MM-DD' menjadi Date 00:00 lokal; tanggal tak sah menjadi null. */
export const keDate = (ymd) => ymdKeTanggal(ymd);
export const keYMD = (tanggal) => tanggalKeYMD(tanggal);
/** Date menjadi 'YYYY-MM'. */
export const keBulan = (tanggal) => keYMD(tanggal)?.slice(0, 7) ?? null;

/** Judul dari server; kosong atau hanya spasi diganti nama cadangan agar batang tidak tampil tanpa tulisan. */
const judulAtauCadangan = (judul, cadangan) => String(judul ?? '').trim() || cadangan;

// Definisinya di aturanAgenda.js (dipakai juga tabel, dialog hapus, dan kartu guru); diekspor ulang agar impor lama tetap sah.
export { JUDUL_AGENDA_CADANGAN };
const judulAgenda = judulAgendaTampil;

function batang({
  id, judul, mulai, selesai, jenisBatang, sifat, terkunci, agenda = null, jenisAgenda = null, tampilan = null, lencana = null,
}) {
  const dari = keDate(mulai);
  const sampai = keDate(selesai);
  if (!dari || !sampai) return null;
  const { ikon, warna } = tampilan ?? tampilanSifat(sifat);
  const jenis = jenisBatang === JENIS_BATANG.AGENDA
    ? labelJenis(jenisAgenda)
    : jenisBatang === JENIS_BATANG.LIBUR_NASIONAL ? 'Libur nasional atau cuti bersama' : 'Data lama dari menu Hari';
  const jam = teksJamPulang(sifat, agenda?.jam_pulang);
  return {
    id,
    // Jam di depan agar tidak ikut terpotong di sel sempit; `resource.judul` tetap judul asli (dipakai pencarian).
    title: jam ? `Pulang ${agenda.jam_pulang}: ${judul}` : judul,
    start: dari,
    // Penutup eksklusif: react-big-calendar menghitung hari penuh dari awal sampai awal hari sesudah selesai.
    end: keDate(geserHari(selesai, 1)),
    allDay: true,
    resource: {
      jenisBatang, judul, mulai, selesai, sifat, ikon, warna, terkunci, agenda, jam, lencana,
      nama: `${jenis}, ${judul}, ${formatRentang(mulai, selesai)}${jam ? `, ${jam}` : ''}${terkunci ? ', terkunci' : ''}${
        lencana ? `, untuk ${lencana.lengkap}` : ''}`,
    },
  };
}

/**
 * Batang kalender dari dua jawaban server.
 * - Batang bisa diubah: hanya dari daftar agenda (butuh `id` dan `diperbarui_pada`).
 * - Hari `sumber` AGENDA tidak digambar ulang dari kalender; batangnya sudah ada dari daftar agenda
 *   (hari itu mencantumkannya lewat `agenda_ids`).
 * - Batang terkunci: libur nasional (satu gaya, judul dari server) dan baris lama dari menu Hari.
 * - `labelAgenda(agenda)` memberi lencana cakupan ({ pendek, lengkap }) pada batang agenda.
 */
export function susunBatang({ agenda, hari, labelAgenda = null }) {
  const hasil = [];
  for (const a of Array.isArray(agenda) ? agenda : []) {
    if (!a || !adalahYMD(a.tanggal_mulai) || !adalahYMD(a.tanggal_selesai)) continue;
    const dibuat = batang({
      id: `agenda:${a.id}`,
      judul: judulAgenda(a.judul),
      mulai: a.tanggal_mulai,
      selesai: a.tanggal_selesai,
      jenisBatang: JENIS_BATANG.AGENDA,
      sifat: a.sifat_hari,
      terkunci: false,
      agenda: a,
      jenisAgenda: a.jenis,
      lencana: labelAgenda ? labelAgenda(a) : null,
    });
    if (dibuat) hasil.push(dibuat);
  }
  for (const h of Array.isArray(hari) ? hari : []) {
    if (!h || !adalahYMD(h.tanggal)) continue;
    if (h.sumber === SUMBER.LIBUR_NASIONAL) {
      const dibuat = batang({
        id: `nasional:${h.tanggal}`,
        judul: judulAtauCadangan(h.judul, 'Libur nasional'),
        mulai: h.tanggal,
        selesai: h.tanggal,
        jenisBatang: JENIS_BATANG.LIBUR_NASIONAL,
        sifat: 'LIBUR',
        terkunci: true,
      });
      if (dibuat) hasil.push(dibuat);
    } else if (h.sumber === SUMBER.LAMA) {
      const dibuat = batang({
        id: `lama:${h.tanggal}`,
        judul: `${judulAtauCadangan(h.judul, 'Tanggal khusus')} (lama)`,
        mulai: h.tanggal,
        selesai: h.tanggal,
        jenisBatang: JENIS_BATANG.LAMA,
        sifat: h.sifat,
        terkunci: true,
        // Baris lama selalu berikon jam, apa pun sifatnya, agar terbaca sebagai data lama.
        tampilan: TAMPILAN_LAMA,
      });
      if (dibuat) hasil.push(dibuat);
    }
  }
  return hasil;
}

/** Menyaring batang menurut judul (huruf besar kecil diabaikan). Kata kosong mengembalikan semuanya. */
export function saringBatang(daftar, kata) {
  const cari = String(kata ?? '').trim().toLowerCase();
  if (!cari) return daftar;
  return daftar.filter((b) => b.resource.judul.toLowerCase().includes(cari));
}

/** Penanda sel per tanggal: libur mingguan, di luar semester, dan pola yang belum beres. */
export function petaSel(hari) {
  const peta = {};
  for (const h of Array.isArray(hari) ? hari : []) {
    if (!h || !adalahYMD(h.tanggal)) continue;
    peta[h.tanggal] = {
      libur: h.sifat === 'LIBUR' && (h.sumber === SUMBER.POLA_MINGGUAN || h.sumber === SUMBER.BAWAAN),
      luarSemester: h.sumber === SUMBER.SEMESTER,
      polaBermasalah: h.pola === 'TIDAK_DIATUR' || h.pola === 'BERTENTANGAN',
    };
  }
  return peta;
}

/**
 * Isian awal dialog Tambah dari slot yang dipilih. `tanggalSlot` berisi tanggal-tanggal yang disorot
 * (satu klik: satu tanggal; seret: rentang berurutan). Tanggal selesai selalu yang terakhir.
 */
export function isianDariSlot(tanggalSlot) {
  const daftar = (Array.isArray(tanggalSlot) ? tanggalSlot : []).map(keYMD).filter(Boolean).sort();
  if (daftar.length === 0) return { tanggal_mulai: '', tanggal_selesai: '' };
  return { tanggal_mulai: daftar[0], tanggal_selesai: daftar.at(-1) };
}

/** Teks aksesibel sel tanggal untuk tombol tambah; penanda sel (libur, di luar semester) ikut dibacakan. */
export function namaSelTanggal(ymd, penanda = {}) {
  const tambahan = [
    penanda.libur ? 'Libur mingguan' : null,
    penanda.luarSemester ? 'Di luar semester' : null,
    penanda.khusus ? 'Ada agenda khusus tingkat atau kelas' : null,
  ].filter(Boolean);
  return `Tambah agenda pada ${formatTanggal(ymd)}${tambahan.length > 0 ? `. ${tambahan.join('. ')}` : ''}`;
}

/** Jumlah hari rentang kisi, untuk pemeriksaan batas. */
export const jumlahHariKisi = ({ dari, sampai }) => selisihHari(dari, sampai) + 1;

/** Isian awal dialog: dari agenda yang diubah, atau dari slot (dan jenis bawaan) untuk agenda baru. */
export function isianAwalDialog(agenda, awal) {
  if (agenda) return isianAgenda(agenda);
  const dasar = {
    ...isianAgenda(null),
    tanggal_mulai: awal?.tanggal_mulai ?? '',
    tanggal_selesai: awal?.tanggal_selesai ?? '',
  };
  return awal?.jenis ? gantiJenis(dasar, awal.jenis) : dasar;
}
