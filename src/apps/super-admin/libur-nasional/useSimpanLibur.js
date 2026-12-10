import { useNavigate } from 'react-router-dom';
import axiosInstance from 'src/utils/axiosInstance';
import useSimpanTerkunci from 'src/apps/agenda-akademik/useSimpanTerkunci';
import {
  kunciLiburNasional, tambahLiburNasional, tambahLiburNasionalMassal, ubahLiburNasional,
} from 'src/apps/agenda-akademik/apiAgendaAkademik';
import { URL_LIBUR_NASIONAL, namaKunciLibur } from 'src/apps/agenda-akademik/rute';

const kirimLibur = ({ aksi, id, badan }) => {
  if (aksi === 'massal') return tambahLiburNasionalMassal(axiosInstance, badan);
  if (aksi === 'ubah') return ubahLiburNasional(axiosInstance, id, badan);
  return tambahLiburNasional(axiosInstance, badan);
};

/** Simpan dari halaman formulir: berhasil, hasil belum pasti, dan data usang sama-sama kembali ke daftar. */
export default function useSimpanLibur({ userId, onGalat }) {
  const navigate = useNavigate();
  const keDaftar = (state) => navigate(URL_LIBUR_NASIONAL, { state });
  const tahunDari = ({ aksi, badan }) => Number((aksi === 'massal' ? badan[0] : badan).tanggal.slice(0, 4));

  const simpan = useSimpanTerkunci({
    namaKunci: namaKunciLibur(userId),
    daftarKunciKueri: [kunciLiburNasional(userId)],
    mutationFn: kirimLibur,
    onBerhasil: (jawaban, permintaan) => keDaftar({
      tahun: tahunDari(permintaan), pesan: jawaban.pesan ?? 'Libur nasional disimpan.',
    }),
    onGagal: (info, permintaan) => {
      if (info.hasilTidakPasti) keDaftar({ tahun: tahunDari(permintaan) });
      else if (info.usang) keDaftar({ tahun: tahunDari(permintaan), galat: info.pesan });
      // Tempel massal satu transaksi: satu butir ditolak berarti semuanya batal.
      else onGalat(permintaan.aksi === 'massal' ? `${info.pesan} Tidak ada libur yang disimpan.` : info.pesan);
    },
  });

  return { ...simpan, keDaftar };
}
