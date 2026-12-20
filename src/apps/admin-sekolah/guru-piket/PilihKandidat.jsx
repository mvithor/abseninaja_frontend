// Pilihan guru pengganti dari satu permintaan kandidat untuk semua jam yang dipilih. Pilihan jam ditunggu reda dulu,
// supaya mencentang beberapa jam berturut-turut tidak mengirim satu permintaan per centang.
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import { Box, Button } from '@mui/material';
import axiosInstance from '../../../utils/axiosInstance.js';
import useDebouncedValue from '../../../hooks/useDebouncedValue.js';
import Dropdown from '../dasbor/umum/Dropdown.jsx';
import { Bidang, Galat } from '../dasbor/umum/Isian.jsx';
import { opsiKandidat, pesanMuat } from './api.js';
import { adalahYMD, keteranganKandidat } from './aturan.js';

export const JEDA_KANDIDAT_MS = 600;

const PilihKandidat = ({ tanggal, jadwalIds, nilai, nama, onPilih, kecualikan, galat }) => {
  const userId = useSelector((state) => state.user?.userId);
  const ids = [...jadwalIds].sort().join(',');
  const kini = `${tanggal}|${ids}`;
  const reda = useDebouncedValue(kini, JEDA_KANDIDAT_MS);
  const [tanggalReda, idsReda] = reda.split('|');
  const kueri = useQuery({
    ...opsiKandidat(axiosInstance, userId, tanggalReda, idsReda),
    enabled: Boolean(idsReda) && adalahYMD(tanggalReda),
  });

  const menunggu = reda !== kini;
  const daftar = (menunggu ? [] : kueri.data ?? []).filter((k) => k.pegawai_id !== kecualikan);
  let teks = nama || 'Pilih guru pengganti';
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
          nilai: String(k.pegawai_id), teks: k.nama || '-', sub: keteranganKandidat(k) || undefined, dipilih: String(k.pegawai_id) === nilai,
        }))}
        onPilih={(id) => onPilih(id, daftar.find((k) => String(k.pegawai_id) === id)?.nama || '-')}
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
  tanggal: PropTypes.string.isRequired,
  jadwalIds: PropTypes.arrayOf(PropTypes.string).isRequired,
  nilai: PropTypes.string.isRequired,
  nama: PropTypes.string,
  onPilih: PropTypes.func.isRequired,
  kecualikan: PropTypes.number,
  galat: PropTypes.string,
};

export default PilihKandidat;
