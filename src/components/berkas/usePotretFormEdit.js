import { useEffect, useRef, useState } from 'react';
import { useIsMutating, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  KEADAAN_AWAL_POTRET,
  langkahPotretFormEdit,
  statusTungguPotret,
} from './potretFormEdit';

/**
 * Mengambil "potret" data detail untuk mengisi form edit sekali per id.
 *
 * - Kueri detail selalu diambil ulang saat layar dipasang (`refetchOnMount: 'always'`), dan cache
 *   lama tidak pernah dipakai sebagai isi form.
 * - Bila simpanan untuk id yang sama dari kunjungan sebelumnya masih berjalan, form menunggu
 *   simpanan itu selesai lalu memuat ulang data.
 * - Sesudah potret diambil, refetch atau muat ulang tidak mengubahnya, sehingga isian dan berkas
 *   yang belum tersimpan tetap utuh. Nilai awal turunan (anggota, pembina) wajib diambil dari
 *   potret yang sama.
 *
 * Layar memakai `potret` sebagai nilai awal komponen isi form yang diberi `key` id, sehingga tidak
 * ada efek yang menyalin data server ke state form.
 */
export default function usePotretFormEdit({ id, queryKey, queryFn, mutationKey }) {
  const queryClient = useQueryClient();
  const kueri = useQuery({ queryKey, queryFn, refetchOnMount: 'always' });
  const jumlahSimpanan = useIsMutating({ mutationKey });
  const adaSimpananBerjalan = jumlahSimpanan > 0;
  const keadaanRef = useRef(KEADAAN_AWAL_POTRET);
  const [potret, setPotret] = useState(null);

  const { data, status, fetchStatus, dataUpdatedAt, refetch } = kueri;
  // `dataUpdatedAt` dibaca agar layar dirender ulang pada setiap pembaruan data; jumlah pembaruan
  // dibaca dari cache karena hasil useQuery tidak menyertakannya.
  const jumlahPembaruanData = dataUpdatedAt >= 0
    ? queryClient.getQueryState(queryKey)?.dataUpdateCount ?? 0
    : 0;

  useEffect(() => {
    const { aksi, keadaan } = langkahPotretFormEdit(keadaanRef.current, {
      idSaatIni: id,
      data,
      dataId: data?.id,
      status,
      fetchStatus,
      jumlahPembaruanData,
      adaSimpananBerjalan,
    });
    keadaanRef.current = keadaan;
    if (aksi === 'ambil') {
      setPotret({ id: keadaan.idPotret, data });
    } else if (aksi === 'muatUlang') {
      refetch({ cancelRefetch: true });
    }
  }, [id, data, status, fetchStatus, jumlahPembaruanData, adaSimpananBerjalan, refetch]);

  const potretSaatIni = potret && potret.id === String(id).trim() ? potret : null;

  return {
    potret: potretSaatIni,
    status: statusTungguPotret({
      adaPotret: Boolean(potretSaatIni),
      adaSimpananBerjalan,
      fetchStatus,
      status,
    }),
    galat: kueri.error,
    cobaLagi: () => refetch({ cancelRefetch: true }),
  };
}
