// Menu sidebar portal Admin Kantin (KerangkaAdmin): pengelompokan Operasional & Keuangan, memakai rute yang sama
// dengan MenuitemsAdminKantin agar sidebar baru dan lama konsisten.
import {
  IconDashboard,
  IconReceipt,
  IconReportMoney,
  IconShoppingCart,
  IconToolsKitchen2,
  IconWallet,
} from '@tabler/icons-react';
import { AKAR_KANTIN } from '../../theme/admin/rute.js';

const MENU_KANTIN = Object.freeze([
  { id: 'kantin-dashboard', title: 'Dashboard', icon: IconDashboard, href: AKAR_KANTIN },
  { navlabel: true, subheader: 'Operasional' },
  { id: 'kantin-kasir', title: 'Kasir POS', icon: IconShoppingCart, href: `${AKAR_KANTIN}/kasir` },
  { id: 'kantin-menu', title: 'Katalog Menu', icon: IconToolsKitchen2, href: `${AKAR_KANTIN}/menu` },
  { navlabel: true, subheader: 'Keuangan' },
  { id: 'kantin-dompet', title: 'Dompet & Top-Up', icon: IconWallet, href: `${AKAR_KANTIN}/dompet` },
  { id: 'kantin-transaksi', title: 'Riwayat Transaksi', icon: IconReceipt, href: `${AKAR_KANTIN}/transaksi` },
  { id: 'kantin-pencairan', title: 'Pencairan & Rekon', icon: IconReportMoney, href: `${AKAR_KANTIN}/pencairan` },
]);

export default function useMenuKantin() {
  return MENU_KANTIN;
}
