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
import { useMemo } from 'react';
import useModeKantin from '../../apps/kantin-gerbang/useModeKantin';
import { saringMenuKantin } from '../full/vertical/sidebar/menuSekolah.js';
import { AKAR_KANTIN } from '../../theme/admin/rute.js';

const MENU_KANTIN = Object.freeze([
  { id: 'kantin-dashboard', title: 'Dashboard', icon: IconDashboard, href: AKAR_KANTIN },
  { navlabel: true, subheader: 'Operasional' },
  { id: 'kantin-kasir', title: 'Kasir POS', icon: IconShoppingCart, href: `${AKAR_KANTIN}/kasir`, kantin: 'jual' },
  { id: 'kantin-menu', title: 'Katalog Menu', icon: IconToolsKitchen2, href: `${AKAR_KANTIN}/menu`, kantin: 'jual' },
  { navlabel: true, subheader: 'Keuangan' },
  { id: 'kantin-dompet', title: 'Dompet & Top-Up', icon: IconWallet, href: `${AKAR_KANTIN}/dompet`, kantin: 'jual' },
  { id: 'kantin-transaksi', title: 'Riwayat Transaksi', icon: IconReceipt, href: `${AKAR_KANTIN}/transaksi`, kantin: 'riwayat' },
  { id: 'kantin-pencairan', title: 'Pencairan & Rekon', icon: IconReportMoney, href: `${AKAR_KANTIN}/pencairan`, kantin: 'riwayat' },
]);

export default function useMenuKantin() {
  const kantin = useModeKantin();
  return useMemo(() => saringMenuKantin(MENU_KANTIN, kantin), [kantin]);
}
