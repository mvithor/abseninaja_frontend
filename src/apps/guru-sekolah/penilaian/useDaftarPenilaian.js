// Data menu Penilaian: empat daftar (praktik dan tes, PTS, PAS, tugas), masing-masing satu permintaan per halaman server.
// Tidak ada permintaan per kartu atau per murid; urutan dan saringan dikerjakan di peramban (aturanDaftar.js).
// Daftarnya disimpan sebentar (segarBaca), sehingga kembali dari lembar nilai tanpa tulisan tidak memintanya lagi.
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { rekamSesi } from '../../../utils/cacheSesi.js';
import { ulangiMuat } from '../penilaian-bersama/galatPenilaian.js';
import { buangBasi, opsiSegar } from '../penilaian-bersama/segarBaca.js';
import { muatSemua } from './aturanDaftar.js';
import { jenisDiminta } from './aturanSesi.js';

const BATAS_SESI = 100;
const BATAS_TUGAS = 50;
const SESI = { ...opsiSegar('sesi'), retry: ulangiMuat };
const TUGAS = { ...opsiSegar('tugas'), retry: ulangiMuat };

export default function useDaftarPenilaian(api, userId) {
  const klien = useQueryClient();
  useState(() => {
    buangBasi(klien, ['guru-penilaian-sesi', userId], () => 'sesi');
    buangBasi(klien, ['guru-penilaian-tugas', userId], () => 'tugas');
  });
  const daftarSesi = (jenis, kunciBaris) => () => {
    const konfig = { sesiMasihSama: rekamSesi() };
    return muatSemua((page, limit) => api.daftarPenilaian({ jenis, page, limit }, konfig), BATAS_SESI, kunciBaris);
  };
  const harian = useQuery({
    queryKey: ['guru-penilaian-sesi', userId, 'harian'],
    queryFn: daftarSesi(jenisDiminta('HARIAN'), (b) => b.penilaian_id),
    ...SESI,
  });
  const pts = useQuery({ queryKey: ['guru-penilaian-sesi', userId, 'PTS'], queryFn: daftarSesi('PTS', (b) => b.offering_id), ...SESI });
  const pas = useQuery({ queryKey: ['guru-penilaian-sesi', userId, 'PAS'], queryFn: daftarSesi('PAS', (b) => b.offering_id), ...SESI });
  const tugas = useQuery({
    queryKey: ['guru-penilaian-tugas', userId],
    queryFn: () => {
      const konfig = { sesiMasihSama: rekamSesi() };
      return muatSemua((page, limit) => api.tugasSiapDinilai({ page, limit }, konfig), BATAS_TUGAS, (t) => t.id);
    },
    ...TUGAS,
  });
  return { harian, pts, pas, tugas };
}
