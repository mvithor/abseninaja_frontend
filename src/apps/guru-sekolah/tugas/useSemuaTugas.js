// Semua tugas semester aktif, dipakai daftar, rincian (kelas saudara), dan antrean menilai. Satu kueri bersama; kuncinya
// berawalan ['guru-tugas', userId] supaya pembatalan sesudah kirim atau simpan ikut mengenainya.
import { useQuery } from '@tanstack/react-query';
import { ulangiMuat } from '../penilaian-bersama/galatPenilaian.js';
import { opsiSegar } from '../penilaian-bersama/segarBaca.js';
import { muatSemuaTugas } from './kelompokTugas.js';

const useSemuaTugas = (api, userId, aktif = true) => useQuery({
  queryKey: ['guru-tugas', userId, 'semua'],
  queryFn: () => muatSemuaTugas(api),
  enabled: aktif,
  retry: ulangiMuat,
  ...opsiSegar('tugas'),
});

export default useSemuaTugas;
