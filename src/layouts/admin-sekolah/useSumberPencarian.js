import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import useDebouncedValue from 'src/hooks/useDebouncedValue';
import { JEDA_MS, opsiSumber, rapikanKata } from './pencarian.js';

/** Empat sumber data pencarian. Permintaan baru hanya dikirim setelah kata berhenti berubah selama JEDA_MS. */
export default function useSumberPencarian(kata) {
  const kataTertunda = useDebouncedValue(rapikanKata(kata), JEDA_MS);
  const opsi = opsiSumber(axiosInstance, kataTertunda);
  const murid = useQuery(opsi.murid);
  const guru = useQuery(opsi.guru);
  const staf = useQuery(opsi.staf);
  const kelas = useQuery(opsi.kelas);
  return { kataTertunda, sumber: { murid, guru, staf, kelas } };
}
