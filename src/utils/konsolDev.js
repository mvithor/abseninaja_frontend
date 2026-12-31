/**
 * Keluaran konsol yang hanya menyala pada mode pengembangan (`import.meta.env.DEV`). Di build produksi
 * tidak ada keluaran konsol dari klien HTTP dan soket.
 * `buatLogDev(dev, konsol)` menerima penanda dan konsol sebagai argumen agar dapat diuji dengan DEV palsu.
 */
export function buatLogDev(dev, konsol = console) {
  const aktif = Boolean(dev);
  return {
    error: (...argumen) => { if (aktif) konsol.error(...argumen); },
    info: (...argumen) => { if (aktif) konsol.info(...argumen); },
    warn: (...argumen) => { if (aktif) konsol.warn(...argumen); },
  };
}

export const logDev = buatLogDev(import.meta.env?.DEV);
