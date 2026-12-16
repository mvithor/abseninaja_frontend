// Data halaman Arsip guru: tiga sumber (rekap kelas, rekap ekskul, perangkat ajar) dan SATU pemilih tahun ajaran.
// Jumlah permintaan tetap: tiga GET awal tanpa parameter, lalu paling banyak tiga GET berparameter bila tahun yang
// dipilih berbeda dari bawaan sumber. Tidak ada permintaan per baris; unduhan hanya saat diklik.
import { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import axiosInstance from '../../../utils/axiosInstance';
import { susunUnit, uraiJawabanArsip } from './arsipGuru.js';
import { URL_ARSIP_REKAP } from './arsipRekap.js';
import { URL_ARSIP_EKSKUL } from './arsipEkskul.js';
import { URL_ARSIP_PERANGKAT } from './arsipPerangkat.js';
import { uraiGalatArsip } from './galatArsipGuru.js';
import { gabungTahun, rencanaTahun } from './tahunArsip.js';

export const KUNCI_KUERI_PERANGKAT = 'guru-arsip-perangkat';
const LARIK_KOSONG = Object.freeze([]);
const KOSONG = Object.freeze({ tahun: LARIK_KOSONG, dipilih: null, butir: LARIK_KOSONG });
const SUMBER = Object.freeze({
  rekap: { kunci: 'guru-arsip-rekap', url: URL_ARSIP_REKAP },
  ekskul: { kunci: 'guru-arsip-ekskul', url: URL_ARSIP_EKSKUL },
  perangkat: { kunci: KUNCI_KUERI_PERANGKAT, url: URL_ARSIP_PERANGKAT },
});

const opsiKueri = (jenis, userId, tahunId, aktif = true) => ({
  queryKey: [SUMBER[jenis].kunci, userId, tahunId],
  queryFn: async ({ signal }) => {
    const params = tahunId ? { tahun_ajaran_id: tahunId } : undefined;
    return uraiJawabanArsip(jenis, (await axiosInstance.get(SUMBER[jenis].url, { params, signal })).data);
  },
  enabled: aktif,
  staleTime: 60_000,
  refetchOnWindowFocus: false,
  retry: false,
  networkMode: 'always',
});

const idTahun = (daftar) => gabungTahun(daftar).map((t) => t.id);

// Keadaan satu sumber untuk tahun terpilih: 'memuat', 'galat' (dengan `galat`), atau 'siap' (dengan `isi`).
function keadaanSumber(bawaan, param, rencana) {
  if (bawaan.isError) return { status: 'galat', galat: uraiGalatArsip(bawaan.error) };
  if (bawaan.isPending) return { status: 'memuat' };
  if (rencana.cara === 'kosong') return { status: 'siap', isi: KOSONG };
  if (rencana.cara === 'bawaan') return { status: 'siap', isi: bawaan.data };
  if (param.isError) return { status: 'galat', galat: uraiGalatArsip(param.error) };
  if (param.isPending) return { status: 'memuat' };
  return { status: 'siap', isi: param.data };
}

/**
 * @returns {{ memuat: boolean, tahun: object[], tahunId: string|null, pilihTahun: (id: string) => void,
 *   sumber: Record<string, object>, unit: object[], namaTahun: string, ditolak: boolean, ulang: () => void }}
 */
export default function useArsipGuru() {
  const userId = useSelector((state) => state.user.userId);
  const queryClient = useQueryClient();
  // Pilihan milik satu akun: bila akun berganti selagi halaman terpasang, pilihan lama tidak dipakai lagi.
  const [pilihanTersimpan, setPilihanTersimpan] = useState({ pemilik: userId, id: null });
  const pilihan = pilihanTersimpan.pemilik === userId ? pilihanTersimpan.id : null;

  const bawaan = {
    rekap: useQuery(opsiKueri('rekap', userId, null)),
    ekskul: useQuery(opsiKueri('ekskul', userId, null)),
    perangkat: useQuery(opsiKueri('perangkat', userId, null)),
  };
  const semuaBawaan = Object.values(bawaan);
  const bawaanMemuat = semuaBawaan.some((q) => q.isPending);

  const tahun = useMemo(
    () => gabungTahun(...semuaBawaan.map((q) => q.data?.tahun)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    semuaBawaan.map((q) => q.data),
  );
  const dipilihBawaan = bawaan.rekap.data?.dipilih ?? bawaan.ekskul.data?.dipilih ?? bawaan.perangkat.data?.dipilih ?? null;
  const tahunId = tahun.some((t) => t.id === pilihan) ? pilihan : (dipilihBawaan ?? tahun[0]?.id ?? null);

  const rencana = Object.fromEntries(Object.keys(SUMBER).map((jenis) => [
    jenis,
    bawaan[jenis].data
      ? rencanaTahun({ dipilih: bawaan[jenis].data.dipilih, daftar: idTahun(bawaan[jenis].data.tahun) }, tahunId)
      : { cara: 'kosong' },
  ]));
  const param = {
    rekap: useQuery(opsiKueri('rekap', userId, rencana.rekap.id ?? null, rencana.rekap.cara === 'param')),
    ekskul: useQuery(opsiKueri('ekskul', userId, rencana.ekskul.id ?? null, rencana.ekskul.cara === 'param')),
    perangkat: useQuery(opsiKueri('perangkat', userId, rencana.perangkat.id ?? null, rencana.perangkat.cara === 'param')),
  };

  const sumber = Object.fromEntries(Object.keys(SUMBER).map((jenis) => [
    jenis, keadaanSumber(bawaan[jenis], param[jenis], rencana[jenis]),
  ]));
  const memuat = bawaanMemuat || Object.values(sumber).some((s) => s.status === 'memuat');
  // Ekskul pada server lama (rute belum ada) disembunyikan diam-diam; bagian lain tetap utuh.
  const tampilSumber = Object.fromEntries(Object.entries(sumber).map(([jenis, s]) => [
    jenis, s.status === 'galat' && s.galat.jenis === 'belum_ada' && jenis === 'ekskul' ? { status: 'siap', isi: KOSONG } : s,
  ]));

  const isi = (jenis) => (tampilSumber[jenis].status === 'siap' ? tampilSumber[jenis].isi.butir : LARIK_KOSONG);
  const butirRekap = isi('rekap');
  const butirEkskul = isi('ekskul');
  const butirPerangkat = isi('perangkat');
  const unit = useMemo(
    () => susunUnit({ rekap: butirRekap, ekskul: butirEkskul, perangkat: butirPerangkat }),
    [butirRekap, butirEkskul, butirPerangkat],
  );

  // 403 = akses dicabut: persona disegarkan, lalu pagar rute mengarahkan ke portal yang masih dipegang.
  const ditolak = Object.values(tampilSumber).some((s) => s.status === 'galat' && s.galat.jenis === 'ditolak');
  useEffect(() => {
    if (ditolak) queryClient.invalidateQueries({ queryKey: ['konteks'] });
  }, [ditolak, queryClient]);

  const ulang = () => {
    Object.keys(SUMBER).forEach((jenis) => {
      if (bawaan[jenis].isError) bawaan[jenis].refetch();
      else if (param[jenis].isError) param[jenis].refetch();
    });
  };

  return {
    memuat,
    tahun,
    tahunId,
    namaTahun: tahun.find((t) => t.id === tahunId)?.nama ?? '',
    pilihTahun: (id) => setPilihanTersimpan({ pemilik: userId, id }),
    sumber: tampilSumber,
    unit,
    ditolak,
    ulang,
  };
}
