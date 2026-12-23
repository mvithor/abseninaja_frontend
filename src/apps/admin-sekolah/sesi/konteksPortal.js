// Portal yang memakai halaman Sesi Mengajar. Bawaan (kosong) = admin sekolah. Portal yang hanya melihat memberi:
//   hanyaBaca     true: tanpa tombol Ingatkan, petunjuk pengingat, dan tautan ke halaman admin
//   bolehIngatkan bawaan = !hanyaBaca; portal yang hanya melihat tetapi boleh mengingatkan memberi true
//   sembunyikan   { tidakHadir, catatanJurnal }: bidang yang dikosongkan server, ditulis sebagai disembunyikan
//   Panduan       pengganti keadaan "belum ada jadwal" (menerima `tautanJadwal`)
//   tautanJadwal  alamat jadwal pelajaran milik portal itu, atau null
//   useDaftar, useBuang, useRincian, useLibur    pengganti hook data admin (bentuk hasilnya sama)
//   catatanKaki   elemen di bawah daftar
// Nilainya harus tetap selama halaman terpasang, karena hook di dalamnya dipanggil langsung.
import { createContext, useContext } from 'react';

export const KonteksPortalSesi = createContext(Object.freeze({}));
export const usePortalSesi = () => useContext(KonteksPortalSesi);
