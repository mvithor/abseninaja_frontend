// ID perangkat untuk login web: dibuat SEKALI per browser lalu dipakai ulang (PRD Portal Wali Web §5.1, §6.1).
// Server menyimpan sesi per akun + deviceId, jadi login ulang di browser yang sama mencabut token lama alih-alih
// menumpuk sesi baru. Logout menjalankan localStorage.clear(), sehingga login berikutnya mendapat ID baru.
const KUNCI = 'abseninaja_device_id';
// Sesi API mobile wali memakai ID terpisah supaya login mobile tidak mencabut sesi web di perangkat yang sama.
export const KUNCI_DEVICE_MOBILE = 'abseninaja_device_id_mobile';
const MAKS = 128; // batas panjang deviceId di server

const buatId = () =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? `web-${crypto.randomUUID()}`
    : `web-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

// ID sementara di memori bila penyimpanan tidak bisa dipakai: satu per kunci selama halaman dimuat.
const sementara = new Map();
const idSementara = (kunci) => {
  if (!sementara.has(kunci)) sementara.set(kunci, buatId());
  return sementara.get(kunci);
};

export const ambilDeviceId = (penyimpanan, kunci = KUNCI) => {
  try {
    // Dibaca DI DALAM try, bukan sebagai nilai bawaan parameter: saat peramban memblokir data situs, getter
    // `localStorage` sendiri yang melempar.
    const tempat = penyimpanan === undefined ? globalThis.localStorage : penyimpanan;
    if (!tempat) return idSementara(kunci);
    const ada = tempat.getItem(kunci);
    if (ada && ada.length <= MAKS) return ada;
    const baru = buatId();
    tempat.setItem(kunci, baru);
    return baru;
  } catch {
    // Diblokir atau menolak ditulis: tetap bisa login dengan ID yang sama sampai halaman dimuat ulang.
    return idSementara(kunci);
  }
};
