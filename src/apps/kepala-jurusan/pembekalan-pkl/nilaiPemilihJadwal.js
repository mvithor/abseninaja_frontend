import { adalahTanggalSah, jamKeHM, tanggalKeYMD } from '../../../components/forms/pemilih/formatPemilih.js';

// Jembatan antara string form ('YYYY-MM-DD' dan 'HH:mm', yang dikirim ke API dan dibaca dari API)
// dan Date milik pemilih bersama. State form dan payload tetap string seperti sebelum migrasi.
//
// Hasil ke state: Date sah -> string; null -> ''. Pemilih MUI mengirim null saat satu bagian tanggal atau jam
// dihapus dengan Backspace atau kolom dikosongkan, dan mengirim Invalid Date saat semua bagian terisi tetapi
// nilainya mustahil (mis. 31/02/2026 atau jam di luar jangkauan). Invalid Date -> nilai lama dipertahankan,
// supaya state tidak berubah dan pemilih tetap menampilkan galat bawaan MUI.
// Tanggal form ini kini memakai IsianTanggalString (state string, Invalid Date ditahan di pemilih);
// tanggalDariPemilih tetap tersedia untuk pemakai yang memegang state string tanpa pembungkus itu.
export const tanggalDariPemilih = (tanggal, nilaiLama = '') => {
  if (tanggal === null || tanggal === undefined) return '';
  return adalahTanggalSah(tanggal) ? tanggalKeYMD(tanggal) : nilaiLama;
};

export const jamDariPemilih = (tanggal, nilaiLama = '') => {
  if (tanggal === null || tanggal === undefined) return '';
  return adalahTanggalSah(tanggal) ? jamKeHM(tanggal) : nilaiLama;
};

// Jadwal baru untuk onChange('jadwal', ...), atau null bila string field tidak berubah (mis. jam tidak sah
// yang sedang diketik). Pemanggil tidak memanggil onChange pada null, supaya induk tidak merender ulang
// dan pemilih tidak menimpa ketikan yang belum lengkap.
export const jadwalBerubah = (jadwal, field, nilai) => {
  const lama = jadwal?.[field] || '';
  return nilai === lama ? null : { ...jadwal, [field]: nilai };
};
