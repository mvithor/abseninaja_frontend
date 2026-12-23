// Pilihan guru pengganti; keadaan dan permintaannya dari `useKandidat`.
import PropTypes from 'prop-types';
import { Box, Button } from '@mui/material';
import Dropdown from '../dasbor/umum/Dropdown.jsx';
import { Bidang, Galat } from '../dasbor/umum/Isian.jsx';
import { pesanMuat } from './api.js';
import { keteranganKandidat } from './aturan.js';

const PilihKandidat = ({ kandidat, onPilih, galat }) => {
  const { ids, daftar, kueri, menunggu, terpilih } = kandidat;
  let teks = terpilih?.nama || 'Pilih guru pengganti';
  if (!ids) teks = 'Pilih jam pelajaran dahulu';
  else if (menunggu || kueri.isPending) teks = 'Memuat kandidat';
  else if (kueri.data && daftar.length === 0) teks = 'Tidak ada guru yang dapat dipilih';
  if (ids && kueri.isError && !kueri.data) teks = 'Kandidat belum dapat dimuat';

  return (
    <Bidang label="Guru pengganti" untuk="piket-pengganti">
      <Dropdown
        id="piket-pengganti"
        label="Guru pengganti"
        teks={teks}
        opsi={daftar.map((k) => ({
          nilai: String(k.pegawai_id), teks: k.nama || '-', sub: keteranganKandidat(k) || undefined,
          dipilih: String(k.pegawai_id) === String(terpilih?.pegawai_id),
        }))}
        onPilih={onPilih}
        cari
        teksCari="Cari nama guru"
        galat={Boolean(galat)}
        nonaktif={!ids || daftar.length === 0}
      />
      <Galat>{galat}</Galat>
      {ids && !menunggu && kueri.isError && (
        <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          <Galat>{pesanMuat(kueri.error)}</Galat>
          <Button size="small" variant="text" onClick={() => kueri.refetch()}>Coba lagi</Button>
        </Box>
      )}
    </Bidang>
  );
};

PilihKandidat.propTypes = {
  kandidat: PropTypes.shape({
    ids: PropTypes.string, daftar: PropTypes.array, kueri: PropTypes.object, menunggu: PropTypes.bool, terpilih: PropTypes.object,
  }).isRequired,
  onPilih: PropTypes.func.isRequired,
  galat: PropTypes.string,
};

export default PilihKandidat;
