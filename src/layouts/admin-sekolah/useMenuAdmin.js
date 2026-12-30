// Menu sidebar akun Admin Sekolah. Sumber dan gerbang sama persis dengan SidebarItems (status fitur jurusan, status
// WhatsApp, fiturAktif sesi, label jabatan), lewat susunMenuPortal dan kunci kueri yang sama. Akun admin sekolah hanya
// punya portal ini, jadi gabungan portal dan menu LAD di SidebarItems tidak berlaku. Uji: kerangkaAdmin.test.js.
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import MenuitemsAdminSekolah from 'src/layouts/full/vertical/sidebar/MenuItemsAdminSekolah';
import useStatusWhatsapp from 'src/apps/admin-sekolah/whatsApp/useStatusWhatsapp';
import { susunMenuPortal } from 'src/layouts/full/vertical/sidebar/menuSekolah';
import { sesiAdminAktif } from 'src/apps/admin-sekolah/opsiDaftarIzin';
import { fiturAktifUntukMenu, labelJabatanKepala } from 'src/utils/sekolahSesi';
import useModeKantin from 'src/apps/kantin-gerbang/useModeKantin';

export default function useMenuAdmin() {
  const user = useSelector((state) => state.user);
  // Kerangka terpasang sebelum ProtectedRoute: token kedaluwarsa tidak boleh memicu permintaan (dan muat ulang paksa).
  const aktif = sesiAdminAktif(user);

  const { data: jurusanFiturStatus } = useQuery({
    queryKey: ['jurusan-fitur-status'],
    queryFn: async () => (await axiosInstance.get('/api/v1/admin-sekolah/jurusan/fitur-status')).data,
    enabled: aktif,
  });
  const { fiturNonaktif: whatsappNonaktif } = useStatusWhatsapp({ enabled: aktif });
  const kantin = useModeKantin();

  return susunMenuPortal('admin-sekolah', MenuitemsAdminSekolah, {
    fiturEnabledMap: { jurusan_kompetensi: Boolean(jurusanFiturStatus?.enabled) },
    whatsappNonaktif,
    fiturAktif: fiturAktifUntukMenu(user),
    labelJabatan: labelJabatanKepala(user?.bentukPendidikan),
    kantin,
  });
}
