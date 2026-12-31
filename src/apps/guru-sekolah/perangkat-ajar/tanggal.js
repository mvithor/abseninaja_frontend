// Tanggal pendek ("12 Jan") dalam zona sekolah, untuk sel matriks dan riwayat.
export const tanggalPendek = (iso, timeZone = 'Asia/Jakarta') => {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', { timeZone, day: 'numeric', month: 'short' }).format(d);
};
