// Helper tampilan dashboard Guru BK (design system "AbseninAja Guru BK").

/** Inisial dari nama lengkap, tanpa gelar di belakang koma: "Rahmat Hidayat, S.Pd." → "RH". */
export const inisial = (nama = '') =>
  String(nama)
    .split(',')[0]
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((kata) => kata[0].toUpperCase())
    .join('');

/** "2026-11-18" → "18 Nov" (tanpa tahun, untuk chip tanggal tindak lanjut). */
export const tanggalRingkas = (ymd) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(ymd || '');
  if (!m) return '-';
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12));
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(d);
};

/** Persentase bulat, 0 bila total 0. */
export const persen = (bagian, total) => (total ? Math.round((bagian / total) * 100) : 0);
