import { useRef } from 'react';
import { useMutation } from '@tanstack/react-query';
import { OPSI_MUTASI_TANPA_JEDA, penyimpanKunciHasilTidakPasti } from '../../utils/hasilTidakPasti.js';
import {
  PESAN_BELUM_PASTI, catatJawabanKirim, denganKunci, kunciTersimpan, pesanTidakBerjalan,
} from './kunciKirim.js';

/**
 * Mutasi uang kantin: satu permintaan pada satu waktu, dan kunci idempoten yang bertahan sesudah hasil belum pasti.
 * `sasaranDari(variabel)` menyatakan isi kiriman; `kirim` menerima variabel yang kuncinya sudah diselaraskan.
 * `penandaDari(variabel)` (opsional) menyatakan `{ kunci, nilai }` untuk peringatan yang bertahan sesudah pindah halaman.
 * `onTidakBerjalan(pesan)` dipanggil, bukan `onBerhasil`, bila kiriman ulang dijawab dengan baris yang batal, ditolak, atau
 * gagal. Kuncinya sudah dilepas, jadi kiriman berikutnya wajib membawa kunci baru.
 */
const useMutasiUang = ({
  jenis, kirim, sasaranDari, penandaDari, belumPasti: aturanBelumPasti, onBerhasil, onTidakBerjalan, onGagal,
}) => {
  // Penjaga sinkron: klik kedua dapat tiba sebelum render ulang menonaktifkan tombol.
  const mengirimRef = useRef(false);
  // Jawaban dari sesi sebelumnya (keluar atau ganti akun) tidak boleh menyentuh layar ini.
  const sesiSama = (konteks) => konteks?.sesiKunci === penyimpanKunciHasilTidakPasti.sesi();

  const mutation = useMutation({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationFn: kirim,
    onSuccess: (res, variabel, konteks) => {
      if (!sesiSama(konteks)) return;
      catatJawabanKirim({ sasaran: sasaranDari(variabel), variabel, penanda: penandaDari?.(variabel) });
      const pesanBatal = pesanTidakBerjalan(res, jenis);
      if (pesanBatal) {
        onTidakBerjalan(pesanBatal, { variabel });
        return;
      }
      onBerhasil(res, { variabel, sudahTercatat: res?.data?.idempotent_replay === true });
    },
    onError: (galat, variabel, konteks) => {
      if (!sesiSama(konteks)) return;
      const pesan = PESAN_BELUM_PASTI[jenis];
      const belumPasti = catatJawabanKirim({
        sasaran: sasaranDari(variabel), variabel, galat, pesan, penanda: penandaDari?.(variabel), belumPasti: aturanBelumPasti,
      });
      onGagal(galat, { variabel, belumPasti, pesan });
    },
    onSettled: () => {
      mengirimRef.current = false;
    },
  });

  const ajukan = (variabel) => {
    if (mengirimRef.current) return;
    mengirimRef.current = true;
    mutation.mutate(denganKunci(variabel, kunciTersimpan(sasaranDari(variabel))));
  };

  return { ajukan, isPending: mutation.isPending };
};

export default useMutasiUang;
