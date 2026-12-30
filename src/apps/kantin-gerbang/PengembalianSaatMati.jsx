// Panel pengembalian saldo bagi wali yang tidak punya anak di sekolah berkantin: dipasang hanya bila ada yang perlu
// ditampilkan, supaya anak lulus bersaldo nol tidak memunculkan panel berisi Rp0.
import { useAnakLayakRefund, useTagihanPerluRefundWali } from 'src/apps/wali/kantin/useKantinWali';
import PengembalianSaldoWali from 'src/apps/wali/kantin/PengembalianSaldoWali';
import { adaPengembalian } from './aturanKantin';

// Galat, juga saat diulang sesudah galat, tetap dipasang: panel itu yang memberi tombol coba lagi.
const gagal = (kueri) => kueri.isError || (kueri.isFetched && kueri.data === undefined);

export default function PengembalianSaatMati() {
  const anak = useAnakLayakRefund();
  const tagihan = useTagihanPerluRefundWali();
  const tampil = adaPengembalian(anak.data) || tagihan.data?.items?.length > 0 || gagal(anak) || gagal(tagihan);
  return tampil ? <PengembalianSaldoWali /> : null;
}
