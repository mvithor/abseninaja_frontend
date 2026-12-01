import { useSelector } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { penyimpanKunciHasilTidakPasti } from 'src/utils/hasilTidakPasti';
import { sinkronAbsenin } from '../api';
import { opsiSinkron, perluSinkron } from './sinkron';

// Nomor sesi naik setiap keluar, keluar paksa, dan masuk (lihat hasilTidakPasti.js).
const sesi = () => penyimpanKunciHasilTidakPasti.sesi();

/**
 * Sinkron dari Abseninaja untuk halaman yang sedang dibuka (Beranda atau kelas). `akses` hasil `useAksesLad`; `buka`
 * menahan pemanggilan sampai halamannya memang menampilkan kelas. `aktif` false berarti akun ini tidak memakai sinkron
 * (guru mandiri atau backend lama): tidak ada permintaan, tombol, maupun keterangan.
 */
export default function useSinkronAbsenin(akses, { buka = true } = {}) {
  const qc = useQueryClient();
  const userId = useSelector((state) => state.user?.userId);
  const role = useSelector((state) => state.user?.role);
  const aktif = Boolean(akses.boleh) && buka && perluSinkron({ kemampuan: akses.kemampuan, izin: akses.izin, role });
  const alat = {
    qc, userId, kirim: sinkronAbsenin, sesi,
  };
  const kueri = useQuery({ ...opsiSinkron(alat), enabled: aktif });

  return {
    aktif,
    hasil: aktif ? kueri.data ?? null : null,
    memuat: aktif && kueri.isFetching,
    galat: aktif && !kueri.isFetching ? kueri.error ?? null : null,
    // Galatnya terbaca lewat `galat` di atas.
    perbarui: () => { qc.fetchQuery(opsiSinkron({ ...alat, paksa: true })).catch(() => {}); },
  };
}
