// Penggantian aktif yang penggantinya kemudian izin, sakit, atau nonaktif. Jamnya tidak masuk "Perlu pengganti" karena
// jalurnya Ganti, jadi jumlahnya ditulis di sini. Satu GET daftar penggantian pada rentang yang sama; selagi dimuat atau
// gagal tidak pernah ditulis nol.
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import { Box, Button } from '@mui/material';
import axiosInstance from '../../../utils/axiosInstance.js';
import { DataUsang } from '../dasbor/umum/Kartu.jsx';
import { Galat } from '../dasbor/umum/Isian.jsx';
import { opsiPenggantian, pesanMuat } from './api.js';
import { urutkanPenggantian } from './aturan.js';
import DaftarResponsif from './DaftarResponsif.jsx';
import { KOLOM_TIDAK_TERSEDIA } from './kolomPenggantian.jsx';
import { Keterangan, Penanda } from './Teks.jsx';

const PenggantiTidakTersedia = ({ dari, sampai, aksi }) => {
  const userId = useSelector((state) => state.user?.userId);
  const { data, error, refetch } = useQuery(opsiPenggantian(axiosInstance, userId, dari, sampai));
  const baris = (data ?? []).filter((p) => p.status === 'DIKONFIRMASI' && p.pengganti_tidak_tersedia === true);

  let isi;
  if (error && baris.length === 0) {
    isi = (
      <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
        <Galat>{`Ketersediaan pengganti belum dapat diperiksa. ${pesanMuat(error)}`}</Galat>
        <Button size="small" variant="text" onClick={() => refetch()}>Coba lagi</Button>
      </Box>
    );
  } else if (!data) {
    isi = <Keterangan>Memeriksa ketersediaan pengganti.</Keterangan>;
  } else if (baris.length === 0) {
    isi = <Keterangan>Tidak ada penggantian aktif yang penggantinya tidak tersedia.</Keterangan>;
  } else {
    isi = (
      <>
        {error && <DataUsang onUlang={() => refetch()} />}
        <Penanda>{`${baris.length} penggantian aktif, penggantinya tidak tersedia`}</Penanda>
        <DaftarResponsif
          label="Penggantian dengan pengganti tidak tersedia"
          satuan="penggantian"
          kolom={KOLOM_TIDAK_TERSEDIA}
          baris={urutkanPenggantian(baris)}
          kunci={(p) => p.kelompok_id}
          aksi={aksi}
        />
      </>
    );
  }
  return <Box sx={{ mb: 2, borderRadius: 0 }}>{isi}</Box>;
};

PenggantiTidakTersedia.propTypes = {
  dari: PropTypes.string.isRequired, sampai: PropTypes.string.isRequired, aksi: PropTypes.func.isRequired,
};

export default PenggantiTidakTersedia;
