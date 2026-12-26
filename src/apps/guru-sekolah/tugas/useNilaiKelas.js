// Daftar pengumpulan satu tugas kelas beserta isian nilainya, dipakai rincian dan menilai satu murid. Satu permintaan
// `roster-pengumpulan` tiap daftar kelas dipasang: `gcTime: 0` tidak menyimpan data murid di memori sesudah dilepas,
// jadi pindah antara rincian dan menilai satu murid (atau mundur ke kelas sebelumnya) memintanya lagi.
import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import useIsianNilai from '../penilaian-bersama/useIsianNilai.js';
import { dilewati } from '../penilaian-bersama/aturanNilai.js';
import { aksesHilang, ulangiMuat } from '../penilaian-bersama/galatPenilaian.js';
import { belumAdaNilai, muridTugas } from '../penilaian/aturanSesi.js';
import { rekamSesi } from '../../../utils/cacheSesi.js';

export const INGAT_PERTAMA = 'Nilai langsung terlihat oleh murid dan wali. Sesudah nilai pertama tersimpan, tenggat, judul, dan nilai maksimal tugas tidak bisa diubah.';

const useNilaiKelas = ({ api, userId, tugasId, setelahSimpan, muatSesudahSimpan = true }) => {
  const kotorRef = useRef(false);
  // Tanpa muat ulang, daftar di memori belum tahu bahwa nilai pertama sudah tersimpan.
  const [sudahBernilai, setSudahBernilai] = useState(false);
  const kueri = useQuery({
    queryKey: ['guru-tugas-roster', userId, tugasId],
    queryFn: () => api.rosterPengumpulan(tugasId, { sesiMasihSama: rekamSesi() }),
    enabled: Boolean(tugasId),
    gcTime: 0,
    retry: ulangiMuat,
    // Muat ulang saat tab aktif lagi tidak boleh mengganti daftar selagi ada isian.
    refetchOnWindowFocus: () => !kotorRef.current,
    refetchOnReconnect: () => !kotorRef.current,
  });
  const data = aksesHilang(kueri.error) ? null : kueri.data?.data ?? null;
  const roster = data?.roster ?? [];
  const tugas = data?.tugas;
  const maks = tugas?.maks ?? tugas?.max_score ?? 100;
  const bacaSaja = !data || kueri.data?.meta?.semester_terkunci === true || tugas?.bisa_diisi === false || tugas?.status !== 'PUBLISHED';
  const isian = useIsianNilai({
    murid: muridTugas(roster),
    versi: kueri.dataUpdatedAt,
    maks,
    bidang: { angka: 'score', catatan: 'feedback' },
    kirim: async (kiriman, konfig) => {
      const jawaban = await api.simpanNilaiTugas({ tugas_id: tugasId, ...kiriman }, konfig);
      if (!muatSesudahSimpan && dilewati(jawaban).jumlah === 0 && kiriman.entries.some((e) => (e.score ?? null) !== null)) setSudahBernilai(true);
      setelahSimpan?.();
      return jawaban;
    },
    muatUlang: () => kueri.refetch(),
    kotorRef,
    ingatPertama: !sudahBernilai && belumAdaNilai(roster) ? INGAT_PERTAMA : '',
    muatSesudahSimpan,
  });
  return { kueri, data, isian, bacaSaja, maks };
};

export default useNilaiKelas;
