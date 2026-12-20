// "Guru pengganti": daftar penggantian dalam rentang tanggal (bawaan hari ini, paling lama 31 hari).
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import { Box, Typography } from '@mui/material';
import { IconReplace } from '@tabler/icons-react';
import axiosInstance from '../../../utils/axiosInstance.js';
import IsianTanggalString from '../../../components/forms/pemilih/IsianTanggalString.jsx';
import { useSchoolTimezone } from '../../../hooks/useSchoolTimezone.js';
import { hariIniSekolah } from '../../../utils/waktuSekolah.js';
import { PenyediaToast } from '../dasbor/umum/Toast.jsx';
import { PONSEL } from '../dasbor/umum/layar.js';
import { Bidang, Galat } from '../dasbor/umum/Isian.jsx';
import { pemilihKotak } from '../dasbor/umum/rancangan.js';
import { opsiPenggantian } from './api.js';
import { galatRentang, urutkanPenggantian } from './aturan.js';
import BingkaiDaftar, { IsiDaftar } from './BingkaiDaftar.jsx';
import DaftarResponsif from './DaftarResponsif.jsx';
import { KOLOM_PENGGANTIAN } from './kolomPenggantian.jsx';

const PilihanRentang = ({ dari, sampai, onDari, onSampai, galat }) => (
  <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 170px))', gap: '8px', [PONSEL]: { width: '100%', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' } }}>
    {[['ganti-dari', 'Dari', dari, onDari], ['ganti-sampai', 'Sampai', sampai, onSampai]].map(([id, teks, nilai, ubah]) => (
      <Bidang key={id} label={teks} untuk={id}>
        <Box sx={pemilihKotak}>
          <IsianTanggalString id={id} nilai={nilai} onChange={ubah} error={Boolean(galat)} slotProps={{ textField: { size: 'small' } }} />
        </Box>
      </Bidang>
    ))}
  </Box>
);
PilihanRentang.propTypes = {
  dari: PropTypes.string.isRequired, sampai: PropTypes.string.isRequired, onDari: PropTypes.func.isRequired,
  onSampai: PropTypes.func.isRequired, galat: PropTypes.string,
};

const IsiHalaman = () => {
  const userId = useSelector((state) => state.user?.userId);
  const hariIni = hariIniSekolah(useSchoolTimezone());
  const [dari, setDari] = useState(hariIni);
  const [sampai, setSampai] = useState(hariIni);
  const galat = galatRentang(dari, sampai);
  const kueri = useQuery({ ...opsiPenggantian(axiosInstance, userId, dari, sampai), enabled: !galat });

  return (
    <BingkaiDaftar
      judul="Guru pengganti"
      keterangan="Penggantian jam pelajaran yang dipilih guru piket atau admin sekolah."
      judulKartu="Daftar penggantian"
      idJudul="piket-judul-penggantian"
      aksiKartu={<PilihanRentang dari={dari} sampai={sampai} onDari={setDari} onSampai={setSampai} galat={galat} />}
    >
      {galat ? <Galat>{galat}</Galat> : (
        <IsiDaftar
          kueri={kueri}
          kosong={{ ikon: IconReplace, judul: 'Tidak ada penggantian', keterangan: 'Belum ada penggantian pada rentang tanggal ini.' }}
        >
          {(data) => (
            <DaftarResponsif
              key={`${dari}:${sampai}`}
              label="Daftar penggantian"
              satuan="penggantian"
              kolom={KOLOM_PENGGANTIAN}
              baris={urutkanPenggantian(data)}
              kunci={(p) => p.kelompok_id}
              ambang={860}
            />
          )}
        </IsiDaftar>
      )}
    </BingkaiDaftar>
  );
};

const HalamanPenggantian = () => (
  <PenyediaToast>
    <IsiHalaman />
  </PenyediaToast>
);

export default HalamanPenggantian;
