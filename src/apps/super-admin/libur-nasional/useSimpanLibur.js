import { useNavigate } from 'react-router-dom';
import axiosInstance from 'src/utils/axiosInstance';
import useSimpanTerkunci from 'src/apps/agenda-akademik/useSimpanTerkunci';
import { kirimLibur, kunciLiburNasional } from 'src/apps/agenda-akademik/apiAgendaAkademik';
import { ringkasDampak } from 'src/apps/agenda-akademik/aturanAgenda';
import { URL_LIBUR_NASIONAL, namaKunciLibur } from 'src/apps/agenda-akademik/rute';

/** Simpan dari halaman formulir: berhasil, hasil belum pasti, dan data usang sama-sama kembali ke daftar. */
export default function useSimpanLibur({ userId, onGalat, onMintaAlasan }) {
  const navigate = useNavigate();
  const keDaftar = (state) => navigate(URL_LIBUR_NASIONAL, { state });
  const tahunDari = ({ aksi, badan }) => Number((aksi === 'massal' ? badan[0] : badan).tanggal.slice(0, 4));

  const simpan = useSimpanTerkunci({
    namaKunci: namaKunciLibur(userId),
    daftarKunciKueri: [kunciLiburNasional(userId)],
    mutationFn: (permintaan) => kirimLibur(axiosInstance, permintaan),
    onBerhasil: (jawaban, permintaan) => keDaftar({
      tahun: tahunDari(permintaan),
      hasil: { pesan: jawaban.pesan ?? 'Libur nasional disimpan.', dampak: ringkasDampak(jawaban.dampak) },
    }),
    onGagal: (info, permintaan) => {
      if (info.mintaKonfirmasiLampau && !permintaan.alasan) onMintaAlasan(permintaan);
      else if (info.hasilTidakPasti) keDaftar({ tahun: tahunDari(permintaan) });
      else if (info.usang) keDaftar({ tahun: tahunDari(permintaan), galat: info.pesan });
      // Tempel massal satu transaksi: satu butir ditolak berarti semuanya batal.
      else onGalat(permintaan.aksi === 'massal' ? `${info.pesan} Tidak ada libur yang disimpan.` : info.pesan);
    },
  });

  return { ...simpan, keDaftar };
}
