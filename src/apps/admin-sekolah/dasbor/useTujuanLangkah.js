// Membuka menu tujuan sebuah langkah penyiapan. Penentu tujuan dibaca saat tombol ditekan (aturan/tujuan.js).
import { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { tujuanLangkah } from './aturan/tujuan.js';

// Kunci dan sumber yang sama dengan menu sidebar, jadi gerbang tombol sama dengan gerbang menunya.
const FITUR_JURUSAN = {
  queryKey: ['jurusan-fitur-status'],
  queryFn: async () => (await axiosInstance.get('/api/v1/admin-sekolah/jurusan/fitur-status')).data,
};

export default function useTujuanLangkah() {
  const navigate = useNavigate();
  const klien = useQueryClient();
  const smk = useSelector((state) => state.user?.bentukPendidikan === 'SMK');
  const [sibuk, setSibuk] = useState(false);
  const terpasang = useRef(true);
  useEffect(() => {
    terpasang.current = true;
    return () => { terpasang.current = false; };
  }, []);

  const buka = async (n) => {
    setSibuk(true);
    const jurusanAktif = n === 4 && smk
      ? await klien.ensureQueryData(FITUR_JURUSAN).then((d) => Boolean(d?.enabled), () => false)
      : false;
    const ke = await tujuanLangkah(axiosInstance, n, { smk, jurusanAktif });
    // Sudah pindah halaman selagi menunggu: jangan menarik pengguna kembali.
    if (!terpasang.current) return;
    setSibuk(false);
    navigate(ke);
  };

  return { buka, sibuk };
}
