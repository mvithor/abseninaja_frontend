// Enam status sesi dari server (kontrak v1.2). `jenis` menentukan rupa lencana dan garis tepi baris.

const RUPA = Object.freeze({
  sudah_diisi: Object.freeze({ label: 'Sudah diisi', jenis: 'diisi' }),
  belum_diisi: Object.freeze({ label: 'Belum diisi', jenis: 'lewat' }),
  berlangsung: Object.freeze({ label: 'Berlangsung', jenis: 'berlangsung' }),
  belum_mulai: Object.freeze({ label: 'Belum mulai', jenis: 'menunggu' }),
  guru_nonaktif: Object.freeze({ label: 'Guru nonaktif', jenis: 'nonaktif' }),
  // Warna dan garis tepinya sama dengan "Guru nonaktif"; ikonnya sendiri (PenandaStatus).
  guru_berhalangan: Object.freeze({ label: 'Guru berhalangan', jenis: 'nonaktif' }),
});

const TAK_DIKENAL = Object.freeze({ label: 'Status tidak dikenal', jenis: 'nonaktif' });

export const DAFTAR_STATUS = Object.freeze(Object.keys(RUPA));

/** `{ label, jenis }`; jenis: 'diisi' | 'lewat' | 'berlangsung' | 'menunggu' | 'nonaktif'. */
export const rupaStatus = (status) => (Object.hasOwn(RUPA, status) ? RUPA[status] : TAK_DIKENAL);

/** Absensi sudah masuk tetapi jurnalnya belum: tanda terpisah, status sesinya tetap "Sudah diisi". */
export const jurnalBelum = (sesi) => sesi.status === 'sudah_diisi' && sesi.jurnalTerisi === false;
