// Kandidat pengganti dan pilihannya. Pilihan hanya berlaku untuk tanggal dan jam yang dipakai saat memilih, dan hanya
// selagi daftar terbaru masih memuatnya; selain itu dikosongkan. Pilihan jam ditunggu reda dulu, supaya mencentang
// beberapa jam berturut-turut tidak mengirim satu permintaan per centang.
import { useState } from 'react';
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from '../../../utils/axiosInstance.js';
import useDebouncedValue from '../../../hooks/useDebouncedValue.js';
import { opsiKandidat } from './api.js';
import { adalahYMD } from './aturan.js';

export const JEDA_KANDIDAT_MS = 600;
const KOSONG = Object.freeze({ id: '', kunci: '' });

export default function useKandidat({ tanggal, jadwalIds, kecualikan }) {
  const userId = useSelector((state) => state.user?.userId);
  const ids = [...jadwalIds].sort().join(',');
  const kini = `${tanggal}|${ids}`;
  const reda = useDebouncedValue(kini, JEDA_KANDIDAT_MS);
  const [tanggalReda, idsReda] = reda.split('|');
  const kueri = useQuery({
    ...opsiKandidat(axiosInstance, userId, tanggalReda, idsReda),
    enabled: Boolean(idsReda) && adalahYMD(tanggalReda),
  });
  const [pilihan, setPilihan] = useState(KOSONG);

  const menunggu = reda !== kini;
  const daftar = (menunggu ? [] : kueri.data?.daftar ?? []).filter((k) => String(k.pegawai_id) !== String(kecualikan));
  // Daftar "terbaru": sesudah jeda, tidak sedang diambil ulang, dan pengambilan terakhirnya tidak gagal.
  const siap = Boolean(ids) && !menunggu && Boolean(kueri.data) && !kueri.isFetching && !kueri.isError;
  const terpilih = pilihan.kunci === kini ? daftar.find((k) => String(k.pegawai_id) === pilihan.id) : undefined;
  if (pilihan.id && (pilihan.kunci !== kini || (siap && !terpilih))) setPilihan(KOSONG);

  return {
    ids,
    daftar,
    kueri,
    menunggu,
    terpilih,
    /** Keadaan izin guru asal untuk tanggal dan jam ini; null selagi belum diketahui atau server lama. */
    guruAsal: !ids || menunggu ? null : kueri.data?.guruAsal ?? null,
    /** Selagi daftar diperiksa, tombol kirim dimatikan. */
    memeriksa: Boolean(ids) && (menunggu || kueri.isFetching),
    /** Id yang boleh dikirim; kosong bila belum dipilih atau tidak dapat dipastikan masih ada. */
    idSah: siap && terpilih ? pilihan.id : '',
    pilih: (id) => setPilihan({ id, kunci: kini }),
  };
}
