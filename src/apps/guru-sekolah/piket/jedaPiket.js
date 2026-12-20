// Jeda dari server (429 atau 503, Retry-After) untuk fitur piket, disimpan sebagai tenggat sehingga tidak mengulang dari
// awal saat dialog atau halaman dibuka lagi. 'baca' dan 'tulis' punya batas sendiri per akun. Milik sesi masuk.
import { useEffect, useState } from 'react';
import { ambilGenerasiSesi } from '../../../utils/cacheSesi.js';
// Pembaca yang tidak menjepit: jendela batas tulis bisa lebih panjang daripada jeda unggahan.
import { bacaRetryAfterDetik } from '../../admin-sekolah/data-wali-siswa/tautanAktivasiWali.js';

const DETIK_BAWAAN = 5;
const tahanan = new Map();

const berlaku = (nama) => {
  const t = tahanan.get(nama);
  return t && t.sesi === ambilGenerasiSesi() && Date.now() < t.sampai ? t : null;
};

export const sisaJeda = (nama) => {
  const t = berlaku(nama);
  return t ? Math.ceil((t.sampai - Date.now()) / 1000) : 0;
};

export const catatJeda = (nama, galat) => {
  const respons = galat?.response;
  if (respons?.status !== 429 && respons?.status !== 503) return;
  // Tanpa Retry-After, 503 pada pembacaan tidak ditahan supaya ulang otomatisnya tetap jalan.
  const detik = bacaRetryAfterDetik(respons.headers) ?? (respons.status === 429 || nama === 'tulis' ? DETIK_BAWAAN : null);
  if (!detik) return;
  tahanan.set(nama, { sampai: Date.now() + detik * 1000, sesi: ambilGenerasiSesi(), galat });
};

/** Membungkus pembacaan: sebelum tenggatnya habis, galat yang sama dilempar tanpa jaringan. */
export const hormatiJeda = (nama, jalankan) => async (...argumen) => {
  const tahan = berlaku(nama);
  if (tahan) throw tahan.galat;
  try {
    return await jalankan(...argumen);
  } catch (galat) {
    catatJeda(nama, galat);
    throw galat;
  }
};

export const lupakanJeda = () => tahanan.clear();

/** Detik tersisa; komponen digambar ulang tiap detik selama jeda berjalan. */
export function useSisaJedaPiket(nama) {
  const [, setDetak] = useState(0);
  const sisa = sisaJeda(nama);
  const berjalan = sisa > 0;
  useEffect(() => {
    if (!berjalan) return undefined;
    const pewaktu = setInterval(() => setDetak((n) => n + 1), 1000);
    return () => clearInterval(pewaktu);
  }, [berjalan]);
  return sisa;
}
