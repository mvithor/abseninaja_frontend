// Mode demo (`VITE_DEMO=1`): berkas rekaman dimuat dari modul dan dibuka lewat alamat `blob:`, jadi pemeriksa alamat
// berkas menerimanya di samping http dan https. Di luar mode demo selalu false.
export const alamatBerkasDemo = (alamat) => import.meta.env?.VITE_DEMO === '1'
  && typeof alamat === 'string' && alamat.startsWith('blob:');
