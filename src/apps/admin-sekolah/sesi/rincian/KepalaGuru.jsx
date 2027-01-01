// Kepala isi panel: inisial, guru, mapel dan jam, lencana status (kelas .sx-dh rancangan).
import { Box } from '@mui/material';
import { IconNotebook } from '@tabler/icons-react';
import { HURUF_JUDUL } from '../../../../theme/admin/token.js';
import { inisialNama, jurnalBelum, teksPengganti } from '../aturan.js';
import PenandaStatus from '../PenandaStatus.jsx';
import { bentukSesi } from '../bentuk.js';

const KepalaGuru = ({ sesi }) => (
  <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: '16px', m: '8px 0 24px' }}>
    <Box
      aria-hidden
      sx={(t) => ({
        flex: '0 0 48px', height: 48, borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        background: t.admin.merek[100], color: t.admin.merek[800], fontWeight: 600, fontSize: '14px', lineHeight: 1,
      })}
    >
      {inisialNama(sesi.guru?.nama)}
    </Box>
    <Box sx={{ flex: '1 1 auto', minWidth: 0, overflowWrap: 'anywhere' }}>
      <Box sx={{ fontFamily: HURUF_JUDUL, fontWeight: 600, fontSize: '15px', lineHeight: 1.4 }}>
        {sesi.guru?.nama ?? 'Guru belum ditentukan'}
      </Box>
      <Box sx={(t) => ({ fontSize: '15px', color: t.admin.warna.tinta500 })}>
        {`${sesi.mapel.nama} · ${sesi.jamMulai} sampai ${sesi.jamSelesai}`}
      </Box>
      {teksPengganti(sesi) && <Box sx={{ mt: '4px', fontSize: '15px' }}>{teksPengganti(sesi)}</Box>}
      <Box sx={{ mt: '12px', display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
        <PenandaStatus status={sesi.status} alasan={sesi.guru?.alasan} penggantian={sesi.penggantian} />
        {jurnalBelum(sesi) && <PenandaStatus status="belum_mulai" teks="Jurnal belum" ikon={IconNotebook} />}
      </Box>
    </Box>
  </Box>
);

KepalaGuru.propTypes = { sesi: bentukSesi.isRequired };

export default KepalaGuru;
