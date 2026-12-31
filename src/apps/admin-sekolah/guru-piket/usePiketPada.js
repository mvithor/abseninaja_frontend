// Guru yang piket pada satu tanggal, untuk tanda "Piket" pada calon pengganti. Server tidak mengirim tanda itu di
// kandidat, jadi digabung dari GET /guru-piket: satu permintaan (kunci yang sama dengan halaman Guru Piket).
import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from '../../../utils/axiosInstance.js';
import { opsiPiket } from './api.js';
import { piketPada } from './aturan.js';

export default function usePiketPada(tanggal, aktif) {
  const userId = useSelector((state) => state.user?.userId);
  const { data } = useQuery({ ...opsiPiket(axiosInstance, userId), enabled: aktif });
  return useMemo(
    () => new Set(aktif && data ? piketPada(data, tanggal).map((p) => String(p.pegawai_id)) : []),
    [aktif, data, tanggal],
  );
}
