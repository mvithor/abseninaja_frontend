// Portal yang memakai halaman Sesi Mengajar. Bawaan (kosong) = admin sekolah. Portal yang hanya melihat memberi:
//   hanyaBaca     true: tanpa tombol Ingatkan, petunjuk pengingat, dan tautan ke halaman admin
//   bolehIngatkan bawaan = !hanyaBaca; portal yang hanya melihat tetapi boleh mengingatkan memberi true
//   sembunyikan   { tidakHadir, catatanJurnal }: bidang yang dikosongkan server, ditulis sebagai disembunyikan
//   Panduan       pengganti keadaan "belum ada jadwal" (menerima `tautanJadwal`)
//   tautanJadwal  alamat jadwal pelajaran milik portal itu, atau null
//   useDaftar, useBuang, useRincian, useLibur    pengganti hook data admin (bentuk hasilnya sama)
//   catatanKaki   elemen di bawah daftar
//   statusTanpaIkon  lencana status hanya tulisan (rancangan 24 Des, admin sekolah dan Waka); kepala sekolah tetap berikon
// Nilainya harus tetap selama halaman terpasang, karena hook di dalamnya dipanggil langsung.
import { createContext, useContext } from 'react';

export const KonteksPortalSesi = createContext(Object.freeze({}));
/** Halaman admin sekolah; hook dan isinya tetap bawaan. */
export const PORTAL_SESI_ADMIN = Object.freeze({ statusTanpaIkon: true });

export const usePortalSesi = () => useContext(KonteksPortalSesi);
