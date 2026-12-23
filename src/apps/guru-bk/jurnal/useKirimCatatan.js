// Kiriman catatan baru: peringatan salin kalimat pelapor, kunci kirim ganda, dan muat ulang daftar terkait.
// Dipakai halaman Tambah Jurnal dan formulir di laci pengaduan.
import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { BK_API } from 'src/components/pemetaan-siswa/pemetaanConfig';
import { invalidasiJurnal } from 'src/components/jurnal-bk/jurnalConfig';
import { pesanGalat } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { isianMenyalinAduan } from './salinanAduan';

const PETUNJUK_DI_LUAR = 'Keluarkan murid di luar kelas tanggung jawab dari isian Murid, lalu simpan lagi.';
const tanpaJaga = (opsi) => opsi;

/**
 * `aduan`: rincian pengaduan yang kalimat pelapornya tidak boleh tersalin. `jaga`: pembungkus opsi mutasi (`jagaMutasiSesi`).
 * `onSibuk` dipanggil serentak dengan kiriman (tanpa menunggu render), untuk layar yang harus menahan tombol tutupnya.
 */
export const useKirimCatatan = ({ jadwalId, pengaduanId, aduan = [], jaga = tanpaJaga, onSibuk, onTersimpan, onGagal }) => {
  const queryClient = useQueryClient();
  // `isPending` baru terbaca sesudah render berikutnya; kunci ini menahan kiriman kedua pada saat yang sama.
  const terkunci = useRef(false);
  // Penolakan kiriman terakhir: menetap di dekat tombol Simpan.
  const [galatKirim, setGalatKirim] = useState('');
  // Kiriman yang menunggu keputusan karena memuat kalimat pelapor. Hanya memegang ketikan pengguna sendiri.
  const [salinan, setSalinan] = useState(null);

  const mutation = useMutation(
    jaga({
      mutationFn: async (payload) =>
        (await axiosInstance.post(`${BK_API}/jurnal`, { ...payload, jadwal_id: jadwalId || undefined, pengaduan_id: pengaduanId || undefined })).data,
      // Isi catatan tidak tertinggal di cache mutasi sesudah formulir dilepas.
      gcTime: 0,
      onSuccess: (data) => {
        invalidasiJurnal(queryClient);
        ['bk-jadwal', 'bk-jadwal-detail', 'bk-pengaduan', 'bk-pengaduan-detail'].forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
        setGalatKirim('');
        onTersimpan(data);
      },
      onError: (err) => {
        terkunci.current = false;
        onSibuk?.(false);
        const pesan = pesanGalat(err, 'Terjadi kesalahan saat menyimpan catatan');
        const muridDiLuar = err?.response?.status === 403 && /siswa|murid/i.test(pesan);
        setGalatKirim(muridDiLuar ? `${pesan.replace(/\.$/, '')}. ${PETUNJUK_DI_LUAR}` : pesan);
        onGagal?.(err, pesan);
      },
    }),
  );

  const kirimSekarang = (payload) => {
    if (terkunci.current) return;
    terkunci.current = true;
    onSibuk?.(true);
    mutation.mutate(payload);
  };

  return {
    mutation,
    galatKirim,
    salinan,
    kirim: (payload) => {
      const isian = [...new Set(aduan.filter(Boolean).flatMap((a) => isianMenyalinAduan(a, payload)))];
      if (isian.length) setSalinan({ payload, isian });
      else kirimSekarang(payload);
    },
    batalSalinan: () => setSalinan(null),
    kirimSalinan: () => {
      setSalinan(null);
      kirimSekarang(salinan.payload);
    },
  };
};
