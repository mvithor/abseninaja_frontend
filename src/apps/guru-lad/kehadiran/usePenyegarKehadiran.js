import { useEffect, useRef } from 'react';
import { useSelector } from 'react-redux';
import { useQueryClient } from '@tanstack/react-query';
import { penyimpanKunciHasilTidakPasti } from 'src/utils/hasilTidakPasti';
import { segarkanKehadiran, sinkronAbsenin, kunciLad } from '../api';
import { sinkronPaksa } from '../sinkron/sinkron';
import { buatPenyegar } from './segarkan';

const sesi = () => penyimpanKunciHasilTidakPasti.sesi();

/**
 * Penyegar kehadiran untuk halaman kelas. Satu penyegar per (akun, kelas) selama halaman terpasang, sehingga membuka
 * tab Kehadiran lagi tidak menggandakan panggilan yang masih berjalan dan sinkron paksa tidak terulang. Jawaban yang
 * tiba sesudah halaman pindah kelas atau dilepas diabaikan.
 *
 * @returns fungsi yang mengambil penyegar kelas yang sedang dibuka.
 */
export default function usePenyegarKehadiran(kelasId) {
  const qc = useQueryClient();
  const userId = useSelector((state) => state.user?.userId);
  const kunci = `${userId}:${kelasId}`;
  const daftar = useRef(new Map());
  const dibuka = useRef(kunci);
  dibuka.current = kunci;
  useEffect(() => {
    dibuka.current = kunci;
    return () => { dibuka.current = null; };
  }, [kunci]);

  return () => {
    if (!daftar.current.has(kunci)) {
      daftar.current.set(kunci, buatPenyegar({
        kirim: () => segarkanKehadiran(kelasId),
        sinkronPaksa: () => sinkronPaksa({
          qc, userId, kirim: sinkronAbsenin, sesi,
        }),
        muatUlang: () => qc.invalidateQueries({ queryKey: kunciLad.daftarKelas }),
        aksesBerubah: () => qc.invalidateQueries({ queryKey: kunciLad.akses }),
        sesi,
        masihDibuka: () => dibuka.current === kunci,
      }));
    }
    return daftar.current.get(kunci);
  };
}
