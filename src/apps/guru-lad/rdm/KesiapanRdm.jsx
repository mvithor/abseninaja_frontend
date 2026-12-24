import PropTypes from 'prop-types';
import { Alert, Box, Chip } from '@mui/material';
import { IconAlertTriangle, IconCircleCheck } from '@tabler/icons-react';
import Bagian from './Bagian';
import DaftarMasalah from './DaftarMasalah';
import { siapUntuk, teksUntuk } from './aturan';

export default function KesiapanRdm({ rdm, petaMurid }) {
  const masalah = rdm.masalah ?? [];
  return (
    <Bagian judul="1. Periksa" keterangan="Yang belum siap dihitung dari nilai dan pengaturan yang sudah tersimpan.">
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        {['SUMATIF', 'SAS'].map((jenis) => {
          const siap = siapUntuk(masalah, jenis);
          const Ikon = siap ? IconCircleCheck : IconAlertTriangle;
          return (
            <Chip
              key={jenis}
              variant="outlined"
              color={siap ? 'success' : 'warning'}
              icon={<Ikon size={18} aria-hidden="true" />}
              label={`Berkas ${teksUntuk(jenis)}: ${siap ? 'bisa diisi' : 'belum bisa diisi'}`}
            />
          );
        })}
      </Box>
      {masalah.length === 0
        ? <Alert severity="success">Tidak ada yang perlu dilengkapi.</Alert>
        : <DaftarMasalah masalah={masalah} petaMurid={petaMurid} />}
    </Bagian>
  );
}

KesiapanRdm.propTypes = {
  rdm: PropTypes.object.isRequired,
  petaMurid: PropTypes.instanceOf(Map).isRequired,
};
