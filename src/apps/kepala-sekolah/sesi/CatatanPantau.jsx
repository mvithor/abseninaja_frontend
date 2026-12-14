// Catatan di bawah daftar (.kx-nt rancangan). Jabatan mengikuti bentuk pendidikan sekolah.
import { Box } from '@mui/material';
import { IconInfoCircle } from '@tabler/icons-react';
import { kapital } from '../jabatan.js';
import { usePenggunaKepsek } from '../usePenggunaKepsek.js';

const CatatanPantau = () => {
  const { jabatanKecil } = usePenggunaKepsek();
  return (
    <Box
      sx={(t) => ({
        display: 'flex', gap: '8px', alignItems: 'flex-start', p: '12px', borderRadius: '12px',
        background: t.admin.warna.kabut, color: t.admin.warna.tinta700, fontSize: '15px', lineHeight: 1.5,
        '& svg': { flex: 'none', mt: '2px', color: t.admin.warna.tinta500 },
      })}
    >
      <IconInfoCircle size={16} stroke={1.6} aria-hidden="true" />
      <span>{`${kapital(jabatanKecil)} memantau. Mengingatkan guru dan mengatur pengganti dilakukan admin sekolah.`}</span>
    </Box>
  );
};

export default CatatanPantau;
