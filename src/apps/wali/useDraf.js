import { useCallback, useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { kunciDraf } from './simpananAkun';

// Draf isian formulir disimpan otomatis selama mengisi. Wali sering berpindah aplikasi di tengah mengisi (mis. membuka
// WhatsApp atau mencari kartu bantuan), jadi isian tidak boleh hilang. Isinya data sensitif (ekonomi, kesehatan, alamat),
// jadi disimpan di sessionStorage: hanya tab ini, hilang saat tab ditutup, dan dibuang saat sesi akun berakhir.
//
// Bentuk tersimpan: { isian, versi }. `versi` = versi server yang menjadi DASAR isian itu, supaya draf lama tidak menimpa
// perubahan yang lebih baru tanpa ketahuan (server menjawab 409).

const simpanan = () => globalThis.sessionStorage;

const baca = (kunci) => {
  if (!kunci) return null;
  try {
    const v = JSON.parse(simpanan().getItem(kunci));
    return v && typeof v === 'object' && v.isian && typeof v.isian === 'object' ? v : null;
  } catch {
    return null;
  }
};

const tulis = (kunci, nilai) => {
  if (!kunci) return;
  try {
    if (nilai) simpanan().setItem(kunci, JSON.stringify(nilai));
    else simpanan().removeItem(kunci);
  } catch {
    // penyimpanan penuh / diblokir: formulir tetap berfungsi tanpa draf
  }
};

const sama = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Apakah ada draf belum disimpan untuk bagian ini (dipakai penanda di halaman isian). */
export const adaDraf = (userId, siswaId, bagian) => Boolean(siswaId && bagian && baca(kunciDraf(userId, siswaId, bagian)));

/**
 * Dipanggil saat simpanan `dikirim` berhasil, juga bila formulirnya sudah dilepas: draf dibuang HANYA bila isinya masih sama
 * dengan yang dikirim. Draf yang sudah berubah dipertahankan dengan dasar versi yang baru.
 */
export const selaraskanDraf = (userId, siswaId, bagian, dikirim, versiBaru) => {
  const kunci = kunciDraf(userId, siswaId, bagian);
  const draf = baca(kunci);
  if (!draf) return;
  tulis(kunci, sama(draf.isian, dikirim) ? null : { isian: draf.isian, versi: versiBaru });
};

/**
 * Keadaan formulir + draf otomatis. `awal` = isian tersimpan di server (atau nilai kosong), `versiAwal` = versinya.
 * Mengembalikan [form, ubah, { versi, dipulihkan, adaPerubahan, masihSama, buangDraf, hapusDraf, tandaiTersimpan }].
 */
export const useDraf = (siswaId, bagian, awal, versiAwal) => {
  const userId = useSelector((state) => state.user?.userId ?? null);
  const kunci = kunciDraf(userId, siswaId, bagian);
  const [pulihan] = useState(() => baca(kunci));
  const [form, setForm] = useState(() => pulihan?.isian ?? awal);
  // null = bagian belum pernah diisi; undefined = server tanpa versi (lihat versiBagian).
  const [versi, setVersi] = useState(() => (pulihan ? pulihan.versi : versiAwal));
  const [dipulihkan, setDipulihkan] = useState(() => Boolean(pulihan));
  const awalRef = useRef({ awal, versiAwal });
  const berubah = useRef(Boolean(pulihan));
  const formRef = useRef(form);
  formRef.current = form;

  // Draf ditulis hanya setelah pengguna benar-benar mengubah sesuatu.
  useEffect(() => {
    if (berubah.current) tulis(kunci, { isian: form, versi });
  }, [form, versi, kunci]);

  const ubah = useCallback((updater) => {
    berubah.current = true;
    setForm(updater);
  }, []);

  const hapusDraf = useCallback(() => {
    berubah.current = false;
    tulis(kunci, null);
  }, [kunci]);

  const buangDraf = useCallback(() => {
    hapusDraf();
    setForm(awalRef.current.awal);
    setVersi(awalRef.current.versiAwal);
    setDipulihkan(false);
  }, [hapusDraf]);

  /**
   * Server menerima `dikirim` dan memberi `versiBaru`. Mengembalikan true bila formulir masih sama dengan yang dikirim (draf
   * dibuang); false bila sudah ada perubahan baru (draf dipertahankan).
   */
  const tandaiTersimpan = useCallback((dikirim, versiBaru) => {
    setVersi(versiBaru);
    if (!sama(formRef.current, dikirim)) {
      tulis(kunci, { isian: formRef.current, versi: versiBaru });
      return false;
    }
    hapusDraf();
    setDipulihkan(false);
    return true;
  }, [kunci, hapusDraf]);

  const adaPerubahan = useCallback(() => berubah.current, []);
  // Dibandingkan dengan isian yang berlaku SEKARANG, juga dari fungsi yang dibuat sebelum render terakhir.
  const masihSama = useCallback((isi) => sama(formRef.current, isi), []);

  return [form, ubah, { versi, dipulihkan, adaPerubahan, masihSama, buangDraf, hapusDraf, tandaiTersimpan }];
};
