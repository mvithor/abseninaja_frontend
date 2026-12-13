// Aturan murni toast: paling banyak tiga bertumpuk, menutup sendiri sesudah enam detik.
export const MAKS_TOAST = 3;
export const LAMA_TOAST_MS = 6000;

export const tambahToast = (daftar, toast) => [...daftar, toast].slice(-MAKS_TOAST);
export const buangToast = (daftar, id) => daftar.filter((t) => t.id !== id);
