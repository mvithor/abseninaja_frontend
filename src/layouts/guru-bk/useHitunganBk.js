import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { hariIniDi } from 'src/components/jurnal-bk/jurnalConfig';
import { opsiHitunganBk, susunHitunganBk } from './hitunganBk.js';
import useKonteksKerangkaBk from './useKonteksKerangkaBk.js';

export default function useHitunganBk() {
  const timezone = useSchoolTimezone();
  const { aktif } = useKonteksKerangkaBk();
  const opsi = opsiHitunganBk(axiosInstance, { aktif, hariIni: hariIniDi(timezone) });
  const pengaduan = useQuery(opsi.pengaduan);
  const jadwal = useQuery(opsi.jadwal);
  const jurnal = useQuery(opsi.jurnal);
  // Sesudah akses dicabut (aktif false), angka yang tersimpan tidak ditampilkan lagi.
  if (!aktif) return {};
  return susunHitunganBk({ pengaduan: pengaduan.data, jadwal: jadwal.data, jurnal: jurnal.data });
}
