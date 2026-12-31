import { kunciIzin } from 'src/apps/wali/simpananAkun';

// Pengajuan izin yang dikirim dari perangkat ini. Server belum punya endpoint daftar izin berstatus
// Menunggu/Ditolak (PRD Mobile Wali §8 no. 12, Q5), dan riwayat hanya memuat izin yang sudah disetujui.
// Supaya orang tua tahu pengajuannya terkirim, respons 201 disimpan di sini per akun (maks 20, terhapus saat logout).
const MAKS = 20;

export const bacaIzinLokal = (userId) => {
  const kunci = kunciIzin(userId);
  if (!kunci) return [];
  try {
    const v = JSON.parse(localStorage.getItem(kunci) || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

export const simpanIzinLokal = (userId, izin, info = {}) => {
  const kunci = kunciIzin(userId);
  if (!kunci) return;
  try {
    const baru = [{ ...izin, ...info, dikirim_pada: new Date().toISOString() }, ...bacaIzinLokal(userId).filter((x) => x.id !== izin?.id)].slice(0, MAKS);
    localStorage.setItem(kunci, JSON.stringify(baru));
  } catch {
    // localStorage penuh/diblokir: cukup tidak ditampilkan.
  }
};

export const hapusIzinLokal = (userId, id) => {
  const kunci = kunciIzin(userId);
  if (!kunci) return;
  try {
    localStorage.setItem(kunci, JSON.stringify(bacaIzinLokal(userId).filter((x) => x.id !== id)));
  } catch {
    // abaikan
  }
};
