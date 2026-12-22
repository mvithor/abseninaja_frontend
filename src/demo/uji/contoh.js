// Rekaman karangan kecil untuk uji. Bukan data sekolah mana pun.
const rekaman = (peran, email, klaim, jawaban, badan = {}) => ({
  versi: 1,
  peran,
  waktu: '2026-12-16T10:30:00+07:00',
  login: { email, badan: { accessToken: 'TOKEN-DIHAPUS', refreshToken: 'TOKEN-DIHAPUS', ...badan }, klaim },
  jawaban,
});

export const CONTOH = {
  guru: rekaman('guru', 'guru@demo.example.com', {
    userId: 7, name: 'Guru Contoh', role: 'pegawai', personas: ['guru_mapel'], timezone_sekolah: 'Asia/Jakarta',
  }, [
    { metode: 'GET', jalur: '/api/v1/konteks', query: '', status: 200, data: { persona: [] } },
    { metode: 'GET', jalur: '/api/v1/daftar', query: 'b=2&a=1', status: 200, data: { data: [1, 2], token: 'TOKEN-DIHAPUS' } },
    { metode: 'GET', jalur: '/api/v1/berkas/1', query: '', status: 200, berkas: 'contoh.pdf', tipe: 'application/pdf', nama: 'Contoh.pdf' },
  ], { sekolahNama: 'SMP Demo' }),
  'admin-sekolah': rekaman('admin-sekolah', 'admin@demo.example.com', { userId: 1, name: 'Admin', role: 'admin sekolah' }, [
    { metode: 'GET', jalur: '/api/v1/daftar', query: 'a=1&b=2', status: 200, data: { data: 'admin' } },
  ]),
  'admin-ppdb': rekaman('admin-ppdb', 'admin@demo.example.com', { userId: 1, name: 'Admin', role: 'admin sekolah' }, []),
};

export const sumberContoh = (rekamanPeran = CONTOH) => ({
  daftarPeran: () => Object.keys(rekamanPeran),
  muat: async (peran) => structuredClone(rekamanPeran[peran]),
  muatBerkas: async (nama) => (nama === 'contoh.pdf' ? new Blob(['%PDF-contoh']) : null),
});
