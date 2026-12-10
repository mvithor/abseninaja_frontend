// Format dan fungsi murni untuk pemilih tanggal dan jam. Tanpa React dan tanpa zona waktu:
// Date dibaca dan ditulis dengan komponen lokal (tahun, bulan, hari, jam, menit), sama seperti
// formatTanggalYMD di form yang sudah ada, supaya nilai yang dikirim ke API tidak berubah.

export const FORMAT_TANGGAL = 'dd/MM/yyyy';
export const FORMAT_JAM = 'HH:mm';

const POLA_YMD = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T\s])/;
const POLA_JAM = /^(\d{1,2})[:.](\d{2})(?:[:.]\d{2}(?:\.\d+)?)?$/;

const dua = (angka) => String(angka).padStart(2, '0');

export const adalahTanggalSah = (nilai) => nilai instanceof Date && !Number.isNaN(nilai.getTime());

// Date -> 'YYYY-MM-DD'; kosong atau tidak sah -> null.
export function tanggalKeYMD(tanggal) {
  if (!adalahTanggalSah(tanggal)) return null;
  return `${String(tanggal.getFullYear()).padStart(4, '0')}-${dua(tanggal.getMonth() + 1)}-${dua(tanggal.getDate())}`;
}

// 'YYYY-MM-DD' (atau awalan ISO 'YYYY-MM-DDTxx') -> Date pada 00:00 lokal; kosong, tidak sah, atau
// tanggal yang tidak ada di kalender (30 Februari) -> null.
export function ymdKeTanggal(teks) {
  if (typeof teks !== 'string') return null;
  const cocok = POLA_YMD.exec(teks.trim());
  if (!cocok) return null;
  const [tahun, bulan, hari] = [Number(cocok[1]), Number(cocok[2]), Number(cocok[3])];
  const hasil = new Date(2000, bulan - 1, hari);
  hasil.setFullYear(tahun);
  if (hasil.getFullYear() !== tahun || hasil.getMonth() !== bulan - 1 || hasil.getDate() !== hari) return null;
  return hasil;
}

// Date -> 'HH:mm' (24 jam); kosong atau tidak sah -> null.
export function jamKeHM(tanggal) {
  if (!adalahTanggalSah(tanggal)) return null;
  return `${dua(tanggal.getHours())}:${dua(tanggal.getMinutes())}`;
}

// 'HH:mm', 'HH:mm:ss', atau 'HH.mm' -> Date pada 1 Januari 1970 lokal; kosong atau di luar 00:00 sampai 23:59 -> null.
export function hmKeTanggal(teks) {
  if (typeof teks !== 'string') return null;
  const cocok = POLA_JAM.exec(teks.trim());
  if (!cocok) return null;
  const [jam, menit] = [Number(cocok[1]), Number(cocok[2])];
  if (jam > 23 || menit > 59) return null;
  return new Date(1970, 0, 1, jam, menit);
}

// Gabung slotProps bawaan dengan tambahan pemakai: tiap slot digabung dangkal, tambahan menang,
// dan slot yang hanya ada di salah satu sisi dipertahankan. Tambahan undefined diabaikan (bawaan
// tidak terhapus); tambahan berupa fungsi (ownerState) => objek dibungkus supaya hasilnya digabung
// ke objek dasar, bukan menggantikannya.
export function gabungSlotProps(dasar = {}, tambahan = {}) {
  const hasil = { ...dasar };
  for (const [slot, nilai] of Object.entries(tambahan ?? {})) {
    if (nilai === undefined) continue;
    const nilaiDasar = dasar?.[slot];
    const dasarObjek = nilaiDasar && typeof nilaiDasar === 'object';
    if (typeof nilai === 'function' && dasarObjek) {
      hasil[slot] = (...argumen) => ({ ...nilaiDasar, ...nilai(...argumen) });
    } else if (dasarObjek && nilai && typeof nilai === 'object') {
      hasil[slot] = { ...nilaiDasar, ...nilai };
    } else {
      hasil[slot] = nilai;
    }
  }
  return hasil;
}
