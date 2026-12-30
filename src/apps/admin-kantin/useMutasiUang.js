import { useEffect, useRef } from 'react';
import { useMutation } from '@tanstack/react-query';
import { OPSI_MUTASI_TANPA_JEDA, penyimpanKunciHasilTidakPasti } from '../../utils/hasilTidakPasti.js';
import {
  PESAN_BELUM_PASTI, catatJawabanKirim, denganKunci, kunciTersimpan, mulaiKirim, pesanTidakBerjalan,
} from './kunciKirim.js';

/**
 * Mutasi uang kantin: satu permintaan pada satu waktu, dan kunci idempoten yang disimpan sejak sebelum POST serta bertahan
 * sesudah hasil belum pasti. Isi yang sama tidak dikirim lagi selama jawabannya ditunggu, juga dari halaman yang dipasang ulang;
 * peringatannya tampil lewat entri penyimpan (`pesan`).
 * `sasaranDari(variabel)` menyatakan isi kiriman; `kirim` menerima variabel yang kuncinya sudah diselaraskan.
 * `penandaDari(variabel)` (opsional) menyatakan `{ kunci, nilai }` untuk peringatan yang bertahan sesudah pindah halaman.
 * `onTidakBerjalan(pesan)` dipanggil, bukan `onBerhasil`, bila kiriman ulang dijawab dengan baris yang batal, ditolak, atau
 * gagal. Kuncinya sudah dilepas, jadi kiriman berikutnya wajib membawa kunci baru.
 */
const useMutasiUang = ({
  jenis, kunciMutasi, kirim, sasaranDari, penandaDari, belumPasti: aturanBelumPasti, onBerhasil, onTidakBerjalan, onGagal,
}) => {
  // Penjaga sinkron: klik kedua dapat tiba sebelum render ulang menonaktifkan tombol.
  const mengirimRef = useRef(false);
  // Panggilan mutasi tetap berjalan sesudah halaman ditinggalkan, tetapi pesannya tidak lagi terbaca siapa pun.
  const terpasangRef = useRef(true);
  useEffect(() => {
    terpasangRef.current = true;
    return () => { terpasangRef.current = false; };
  }, []);
  // Jawaban dari sesi sebelumnya (keluar atau ganti akun) tidak boleh menyentuh layar ini.
  const sesiSama = (konteks) => konteks?.sesiKunci === penyimpanKunciHasilTidakPasti.sesi();

  const mutation = useMutation({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationKey: kunciMutasi,
    mutationFn: kirim,
    // Sasaran dicatat saat dikirim: jawaban wajib mengenai entri yang sama walau prop halaman sudah berganti.
    onMutate: (variabel) => ({
      ...OPSI_MUTASI_TANPA_JEDA.onMutate(), sasaran: sasaranDari(variabel), penanda: penandaDari?.(variabel),
    }),
    onSuccess: (res, variabel, konteks) => {
      if (!sesiSama(konteks)) return;
      const { sasaran, penanda } = konteks;
      const pesanBatal = pesanTidakBerjalan(res, jenis);
      catatJawabanKirim({ sasaran, variabel, penanda, tanpaDibaca: !pesanBatal && !terpasangRef.current });
      if (pesanBatal) {
        onTidakBerjalan(pesanBatal, { variabel });
        return;
      }
      onBerhasil(res, { variabel, sudahTercatat: res?.data?.idempotent_replay === true });
    },
    onError: (galat, variabel, konteks) => {
      if (!sesiSama(konteks)) return;
      const { sasaran, penanda } = konteks;
      const pesan = PESAN_BELUM_PASTI[jenis];
      const belumPasti = catatJawabanKirim({ sasaran, variabel, galat, pesan, penanda, belumPasti: aturanBelumPasti });
      onGagal(galat, { variabel, belumPasti, pesan });
    },
    onSettled: () => {
      mengirimRef.current = false;
    },
  });

  const ajukan = (isi) => {
    if (mengirimRef.current) return;
    const sasaran = sasaranDari(isi);
    const variabel = denganKunci(isi, kunciTersimpan(sasaran));
    if (!mulaiKirim({ sasaran, variabel, penanda: penandaDari?.(variabel) })) return;
    mengirimRef.current = true;
    mutation.mutate(variabel);
  };

  return { ajukan, isPending: mutation.isPending };
};

export default useMutasiUang;
