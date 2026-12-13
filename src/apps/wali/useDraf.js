import { useCallback, useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { kunciDraf } from './simpananAkun';

// Draf isian formulir disimpan otomatis di perangkat. Wali sering berpindah aplikasi di tengah mengisi
// (mis. membuka WhatsApp atau mencari kartu bantuan), jadi isian tidak boleh hilang.

const baca = (kunci) => {
  if (!kunci) return null;
  try {
    const v = JSON.parse(localStorage.getItem(kunci));
    return v && typeof v === 'object' ? v : null;
  } catch {
    return null;
  }
};

/** Apakah ada draf belum disimpan untuk bagian ini (dipakai penanda di Beranda). */
export const adaDraf = (userId, siswaId, bagian) => Boolean(siswaId && bagian && baca(kunciDraf(userId, siswaId, bagian)));

/**
 * Keadaan formulir + draf otomatis. `awal` = isian tersimpan di server (atau nilai kosong).
 * Mengembalikan [form, setForm, { dipulihkan, buangDraf, hapusDraf }].
 */
export const useDraf = (siswaId, bagian, awal) => {
  const userId = useSelector((state) => state.user?.userId ?? null);
  const kunci = kunciDraf(userId, siswaId, bagian);
  const [form, setForm] = useState(() => baca(kunci) || awal);
  const [dipulihkan, setDipulihkan] = useState(() => Boolean(baca(kunci)));
  const awalRef = useRef(awal);
  const berubah = useRef(false);

  // Simpan draf (ditunda 400ms) hanya setelah pengguna benar-benar mengubah sesuatu.
  useEffect(() => {
    if (!berubah.current || !kunci) return undefined;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(kunci, JSON.stringify(form));
      } catch {
        // penyimpanan penuh / diblokir: formulir tetap berfungsi tanpa draf
      }
    }, 400);
    return () => clearTimeout(t);
  }, [form, kunci]);

  const ubah = useCallback((updater) => {
    berubah.current = true;
    setForm(updater);
  }, []);

  const hapusDraf = useCallback(() => {
    berubah.current = false;
    try {
      if (kunci) localStorage.removeItem(kunci);
    } catch {
      // diabaikan
    }
  }, [kunci]);

  const buangDraf = useCallback(() => {
    hapusDraf();
    setForm(awalRef.current);
    setDipulihkan(false);
  }, [hapusDraf]);

  return [form, ubah, { dipulihkan, buangDraf, hapusDraf }];
};
