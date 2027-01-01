// Enam status sesi dari server (kontrak v1.2). `jenis` menentukan rupa lencana dan garis tepi baris.

const RUPA = Object.freeze({
  sudah_diisi: Object.freeze({ label: 'Sudah diisi', jenis: 'diisi' }),
  belum_diisi: Object.freeze({ label: 'Belum diisi', jenis: 'lewat' }),
  berlangsung: Object.freeze({ label: 'Berlangsung', jenis: 'berlangsung' }),
  belum_mulai: Object.freeze({ label: 'Belum mulai', jenis: 'menunggu' }),
  guru_nonaktif: Object.freeze({ label: 'Guru nonaktif', jenis: 'nonaktif' }),
  // Warna dan garis tepinya sama dengan "Guru nonaktif"; ikonnya sendiri (PenandaStatus).
  // Label gabungan untuk saringan; label satu sesi dari `labelSesi`.
  guru_berhalangan: Object.freeze({ label: 'Guru izin atau sakit', jenis: 'nonaktif' }),
});

const TAK_DIKENAL = Object.freeze({ label: 'Status tidak dikenal', jenis: 'nonaktif' });

export const DAFTAR_STATUS = Object.freeze(Object.keys(RUPA));

/** `{ label, jenis }`; jenis: 'diisi' | 'lewat' | 'berlangsung' | 'menunggu' | 'nonaktif'. */
export const rupaStatus = (status) => (Object.hasOwn(RUPA, status) ? RUPA[status] : TAK_DIKENAL);

/**
 * Label satu sesi. Guru berhalangan disebut menurut `guru.alasan` ('izin' atau 'sakit'). Tanpa alasan (Waka tidak menerimanya)
 * jenisnya tidak ditebak: dipakai label gabungan.
 */
export const labelSesi = (status, alasan, penggantian) => {
  const nama = penggantian?.pengganti?.map((p) => p.nama).filter(Boolean).join(', ');
  if (status === 'belum_diisi' && nama) return `Belum diisi (pengganti: ${nama})`;
  if (status !== 'guru_berhalangan' || !alasan) return rupaStatus(status).label;
  return String(alasan).toLowerCase() === 'sakit' ? 'Guru sakit' : 'Guru izin';
};

/** Absensi sudah masuk tetapi jurnalnya belum: tanda terpisah, status sesinya tetap "Sudah diisi". */
export const jurnalBelum = (sesi) => sesi.status === 'sudah_diisi' && sesi.jurnalTerisi === false;
