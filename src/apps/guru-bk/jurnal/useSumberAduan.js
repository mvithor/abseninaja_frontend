// Pengaduan anonim sebagai sumber catatan baru, dipakai halaman Tambah Jurnal dan formulir di laci pengaduan.
// Teks pengaduan TIDAK disalin ke isian: kalimat pelapor bisa terbaca lewat jurnal dan ekspor profil.
import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { BK_API } from 'src/components/pemetaan-siswa/pemetaanConfig';
import { aksesDitolak, belumTerbukti, cobaUlangBk } from 'src/components/jurnal-bk/aksesBk';
import { useKunciBuka } from 'src/components/jurnal-bk/useKunciBuka';
import { KATEGORI_KE_JURNAL } from 'src/components/pengaduan-bk/pengaduanConfig';

export const LARANGAN_SALIN = 'Jangan menyalin teks pengaduan: kalimat pelapor bisa mengarah ke identitasnya.';
// Server tidak mengirim tautan pengaduan pada catatan, jadi Ubah mengenalinya dari judul bawaan di bawah (kode berstrip).
export const judulDariAduan = (judul) => /^Tindak lanjut pengaduan [A-Z0-9]+(-[A-Z0-9]+)+(?![\w-])/.test(judul || '');

export const useSumberAduan = (pengaduanId) => {
  // Kunci per pembukaan: salinan rincian milik halaman pengaduan tidak pernah dipakai sebagai sumber isian.
  const buka = useKunciBuka(pengaduanId);
  const kueri = useQuery({
    queryKey: ['bk-pengaduan-detail', pengaduanId, buka],
    queryFn: async () => (await axiosInstance.get(`${BK_API}/pengaduan/${pengaduanId}`)).data?.data,
    enabled: !!pengaduanId,
    gcTime: 0,
    retry: cobaUlangBk,
  });
  const pengaduan = aksesDitolak(kueri.error) ? undefined : kueri.data;
  return {
    kueri,
    pengaduan,
    // Sesudah formulir terpasang: sumber yang tidak lagi terbukti menahan simpan.
    tertahan: Boolean(pengaduanId) && (!pengaduan || belumTerbukti(kueri)),
    nilaiAwal: pengaduan
      ? {
          kategori: KATEGORI_KE_JURNAL[pengaduan.kategori?.kode],
          judul: `Tindak lanjut pengaduan ${pengaduan.kode_tiket}: ${pengaduan.kategori?.label}`,
          rahasia: true,
        }
      : null,
  };
};
