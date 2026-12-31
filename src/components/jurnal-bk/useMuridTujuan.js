// Murid tujuan formulir (Tambah Jurnal, jadwal konseling): yang dibawa layar asal hanya id. Nama dan kelas baru ada
// sesudah server menjawab sukses pada pembukaan ini, disembunyikan (`tertahan`) bila pemeriksaan ulangnya gagal, dan hilang
// bila aksesnya kemudian ditolak.
import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { BK_API } from 'src/components/pemetaan-siswa/pemetaanConfig';
import { aksesDitolak, belumTerbukti, buangCacheMurid, cobaUlangBk } from './aksesBk';
import { mintaBuktiAkses } from './muridDitolak';
import { useKunciBuka } from './useKunciBuka';

const ambilMurid = async (id) => {
  const s = (await axiosInstance.get(`${BK_API}/pemetaan/siswa/${id}`)).data?.data;
  // Profil berisi data kesehatan dan ekonomi: yang disimpan hanya isian formulir.
  return s ? { id: s.id, nama: s.nama, nis: s.nis, kelas: s.kelas } : null;
};

export const useMuridTujuan = (id) => {
  const queryClient = useQueryClient();
  const buka = useKunciBuka(id);
  // Sesudah ditolak kuerinya dimatikan, supaya cache yang dibuang tidak diminta lagi tanpa henti.
  const [ditolakId, setDitolakId] = useState(null);
  const sudahDitolak = Boolean(id) && ditolakId === id;
  const kueri = useQuery({
    queryKey: ['bk-pemetaan-siswa-detail', id, buka],
    queryFn: () => mintaBuktiAkses(queryClient, () => ambilMurid(id), (murid) => (murid ? [id] : [])),
    enabled: Boolean(id) && !sudahDitolak,
    gcTime: 0,
    refetchOnWindowFocus: 'always',
    retry: cobaUlangBk,
  });
  const ditolakBaru = aksesDitolak(kueri.error);

  useEffect(() => {
    if (!id) {
      setDitolakId(null); // dibuka lagi nanti: akses diperiksa ulang
      return;
    }
    if (!ditolakBaru) return;
    setDitolakId(id);
    buangCacheMurid(queryClient, id);
  }, [id, ditolakBaru, queryClient]);

  const ditolak = sudahDitolak || ditolakBaru;
  const murid = (id && !ditolak && kueri.data) || null;
  const gagal = Boolean(id) && !ditolak && belumTerbukti(kueri);
  return {
    murid,
    tertahan: Boolean(murid) && gagal,
    ditolak,
    memuat: Boolean(kueri.isLoading),
    gagal,
    cobaLagi: () => kueri.refetch(),
  };
};

/**
 * Isian murid formulir mengikuti kiriman layar lain: `daftar` masuk begitu terbukti, keluar bila kemudian ditolak.
 * Pilihan pengguna sendiri tidak disentuh, dan murid yang sudah ia buang tidak dimasukkan lagi oleh jawaban yang sama.
 */
export const useSiswaTujuan = (daftar, setForm) => {
  const sidik = (daftar || []).map((s) => s.id).join(',');
  const [terpasang, setTerpasang] = useState('');
  if (terpasang === sidik) return;
  setTerpasang(sidik);
  const lama = terpasang ? terpasang.split(',') : [];
  const baru = daftar || [];
  setForm((p) => ({
    ...p,
    siswa: [...p.siswa.filter((s) => !lama.includes(s.id) && !baru.some((b) => b.id === s.id)), ...baru],
  }));
};
