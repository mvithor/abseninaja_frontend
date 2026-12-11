// Pengajuan izin yang dikirim dari perangkat ini. Server belum punya endpoint daftar izin berstatus
// Menunggu/Ditolak (PRD Mobile Wali §8 no. 12, Q5), dan riwayat hanya memuat izin yang sudah disetujui.
// Supaya orang tua tahu pengajuannya terkirim, respons 201 disimpan di sini (maks 20, terhapus saat logout).
const KUNCI = 'abseninaja_wali_izin_terkirim';
const MAKS = 20;

export const bacaIzinLokal = () => {
  try {
    const v = JSON.parse(localStorage.getItem(KUNCI) || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

export const simpanIzinLokal = (izin, info = {}) => {
  try {
    const baru = [{ ...izin, ...info, dikirim_pada: new Date().toISOString() }, ...bacaIzinLokal().filter((x) => x.id !== izin?.id)].slice(0, MAKS);
    localStorage.setItem(KUNCI, JSON.stringify(baru));
  } catch {
    // localStorage penuh/diblokir: cukup tidak ditampilkan.
  }
};

export const hapusIzinLokal = (id) => {
  try {
    localStorage.setItem(KUNCI, JSON.stringify(bacaIzinLokal().filter((x) => x.id !== id)));
  } catch {
    // abaikan
  }
};
