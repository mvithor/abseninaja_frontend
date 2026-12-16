import { zonaSah } from '../apps/admin-sekolah/dasbor/aturan/waktu.js';

export const JALUR_LABEL = { REKOMENDASI: 'Rekomendasi', OVERRIDE_MANUAL: 'Override Manual' };

export const DRIFT_LABEL_STYLE = {
  MEMBURUK: { color: '#EF4444', label: 'Memburuk' },
  MEMBAIK: { color: '#16A34A', label: 'Membaik' },
  BERUBAH: { color: '#F59E0B', label: 'Berubah' },
};

// `zona` = zona sekolah, supaya tanggal keputusan tidak bergeser menurut zona perangkat.
export const formatTanggal = (iso, zona) => {
  if (!iso) return '-';
  return new Date(iso).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', timeZone: zonaSah(zona) });
};