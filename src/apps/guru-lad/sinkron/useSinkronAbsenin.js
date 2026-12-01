import { useSelector } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { penyimpanKunciHasilTidakPasti } from 'src/utils/hasilTidakPasti';
import { sinkronAbsenin } from '../api';
import { opsiSinkron, perluSinkron, tampilkanSinkron } from './sinkron';

// Nomor sesi naik setiap keluar, keluar paksa, dan masuk (lihat hasilTidakPasti.js).
const sesi = () => penyimpanKunciHasilTidakPasti.sesi();

/**
 * Sinkron dari Abseninaja untuk halaman yang sedang dibuka (Beranda atau kelas). `akses` hasil `useAksesLad`; `buka`
 * menahan pemanggilan sampai halamannya memang menampilkan kelas. `aktif` false berarti tidak ada tombol maupun
 * keterangan: guru mandiri, backend tanpa sinkron, atau akun yang belum diketahui memakai sinkron (`tampilkanSinkron`).
 */
export default function useSinkronAbsenin(akses, { buka = true } = {}) {
  const qc = useQueryClient();
  const userId = useSelector((state) => state.user?.userId);
  const dipanggil = Boolean(akses.boleh) && buka && perluSinkron({ kemampuan: akses.kemampuan, izin: akses.izin });
  const alat = {
    qc, userId, kirim: sinkronAbsenin, sesi,
  };
  const kueri = useQuery({ ...opsiSinkron(alat), enabled: dipanggil });
  // `errorUpdatedAt` bertahan selama percobaan ulang, jadi tombolnya tidak hilang saat dicoba lagi.
  const aktif = dipanggil && tampilkanSinkron({
    izin: akses.izin, hasil: kueri.data, pernahGagal: Boolean(kueri.error) || kueri.errorUpdatedAt > 0,
  });

  return {
    aktif,
    hasil: aktif ? kueri.data ?? null : null,
    memuat: aktif && kueri.isFetching,
    galat: aktif && !kueri.isFetching ? kueri.error ?? null : null,
    // Galatnya terbaca lewat `galat` di atas.
    perbarui: () => { qc.fetchQuery(opsiSinkron({ ...alat, paksa: true })).catch(() => {}); },
  };
}
