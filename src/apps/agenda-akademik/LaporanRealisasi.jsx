import { useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import {
  Alert, Box, Button, TablePagination, Typography,
} from '@mui/material';
import IsianTanggalString from 'src/components/forms/pemilih/IsianTanggalString';
import axiosInstance from 'src/utils/axiosInstance';
import KerangkaLaporan, { AngkaRingkas, KartuBagian } from './KerangkaLaporan';
import TabelLaporan from './TabelLaporan';
import { OPSI_KUERI_LAPORAN_KALENDER, ambilRealisasi, kunciRealisasi } from './apiLaporanKalender';
import {
  PERAN, formatPersen, namaGuru, namaKelas, pesanRentang,
} from './aturanLaporanKalender';
import { formatRentang } from './aturanAgenda';

export const BARIS_PER_HALAMAN = 25;
export const PESAN_REALISASI_KOSONG = 'Belum ada jadwal pelajaran pada rentang ini.';
const KOSONG = Object.freeze({ dari: '', sampai: '' });
const LEBAR_TANGGAL = Object.freeze({ width: { xs: '100%', sm: 220 } });

const KOLOM_GURU = { kunci: 'guru', label: 'Guru', isi: namaGuru };
const KOLOM_JP = [
  { kunci: 'mapel', label: 'Mata pelajaran', isi: (b) => b.nama_mapel || '-' },
  { kunci: 'kelas', label: 'Kelas', isi: namaKelas },
  { kunci: 'jadwal', label: 'JP terjadwal', angka: true, isi: (b) => b.jp_terjadwal },
  { kunci: 'tempo', label: 'JP jatuh tempo', angka: true, isi: (b) => b.jp_jatuh_tempo },
  { kunci: 'terisi', label: 'JP terlaksana', angka: true, isi: (b) => b.jp_terealisasi },
  { kunci: 'persen', label: 'Terlaksana', angka: true, isi: (b) => formatPersen(b.persen_terealisasi) },
];

/** Guru hanya melihat miliknya, jadi kolom nama tidak perlu. Urutan baris mengikuti server (menurut nama). */
const kolomRealisasi = (peran) => (peran === 'guru' ? KOLOM_JP : [KOLOM_GURU, ...KOLOM_JP]);

const angkaTotalRealisasi = (total) => [
  { label: 'JP terjadwal', nilai: total.jp_terjadwal, bantu: 'seluruh rentang' },
  { label: 'JP jatuh tempo', nilai: total.jp_jatuh_tempo, bantu: 'waktunya sudah lewat' },
  { label: 'JP terlaksana', nilai: total.jp_terealisasi, bantu: 'tercatat hadir atau terlambat' },
  { label: 'Terlaksana', nilai: formatPersen(total.persen_terealisasi), bantu: 'terlaksana dibanding jatuh tempo' },
];

const LaporanRealisasi = ({
  peran, userId, semesterId, tingkatId,
}) => {
  const [rentang, setRentang] = useState(KOSONG);
  const [draf, setDraf] = useState(KOSONG);
  const [galatRentang, setGalatRentang] = useState(null);
  const [halaman, setHalaman] = useState(0);
  // Isian dipasang ulang saat dikosongkan, supaya ketikan tanggal yang tidak sah ikut hilang.
  const [versiIsian, setVersiIsian] = useState(0);
  // Saringan tingkat berganti: kembali ke halaman pertama, rentang tanggal tetap.
  const [tingkatLama, setTingkatLama] = useState(tingkatId);
  if (tingkatLama !== tingkatId) {
    setTingkatLama(tingkatId);
    setHalaman(0);
  }
  const pilihan = {
    semesterId, tingkatId, dari: rentang.dari || null, sampai: rentang.sampai || null,
  };
  const kueri = useQuery({
    queryKey: kunciRealisasi(userId, peran, pilihan),
    queryFn: ({ signal }) => ambilRealisasi(axiosInstance, peran, pilihan, signal),
    enabled: Boolean(userId),
    ...OPSI_KUERI_LAPORAN_KALENDER,
  });
  const semester = kueri.data?.semester;
  const bisaRentang = Boolean(kueri.data?.total) || Boolean(rentang.dari);

  const terapkan = () => {
    const galat = pesanRentang(draf, semester);
    setGalatRentang(galat);
    if (galat) return;
    setRentang(draf);
    setHalaman(0);
  };
  const seluruhSemester = () => {
    setDraf(KOSONG);
    setRentang(KOSONG);
    setGalatRentang(null);
    setHalaman(0);
    setVersiIsian((n) => n + 1);
  };

  return (
    <Box sx={{ display: 'grid', gap: 2, minWidth: 0 }}>
      {bisaRentang && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, alignItems: 'flex-end' }}>
          <Box key={`dari-${versiIsian}`} sx={LEBAR_TANGGAL}>
            <IsianTanggalString label="Dari tanggal" nilai={draf.dari} onChange={(dari) => setDraf((d) => ({ ...d, dari }))} />
          </Box>
          <Box key={`sampai-${versiIsian}`} sx={LEBAR_TANGGAL}>
            <IsianTanggalString label="Sampai tanggal" nilai={draf.sampai} onChange={(sampai) => setDraf((d) => ({ ...d, sampai }))} />
          </Box>
          <Button variant="contained" onClick={terapkan}>Terapkan</Button>
          <Button variant="outlined" onClick={seluruhSemester}>Seluruh semester</Button>
        </Box>
      )}
      {galatRentang && <Alert severity="error" role="alert">{galatRentang}</Alert>}

      <KerangkaLaporan kueri={kueri} peran={peran}>
        {(data) => {
          const halamanAman = Math.min(halaman, Math.max(0, Math.ceil(data.data.length / BARIS_PER_HALAMAN) - 1));
          return (
            <>
              <KartuBagian judul={`Rekap ${formatRentang(data.dari, data.sampai)}`}>
                <AngkaRingkas butir={angkaTotalRealisasi(data.total)} />
              </KartuBagian>
              <KartuBagian judul={peran === 'guru' ? 'Mengajar saya' : 'Rincian per guru, mata pelajaran, dan kelas'}>
                {data.data.length === 0 ? <Alert severity="info">{PESAN_REALISASI_KOSONG}</Alert> : (
                  <>
                    <TabelLaporan
                      label="Realisasi mengajar"
                      kolom={kolomRealisasi(peran)}
                      baris={data.data.slice(halamanAman * BARIS_PER_HALAMAN, (halamanAman + 1) * BARIS_PER_HALAMAN)}
                      kunciBaris={(b, i) => `${b.pegawai_id}-${b.mapel_id}-${b.kelas_id}-${i}`}
                    />
                    {data.data.length > BARIS_PER_HALAMAN && (
                      <TablePagination
                        component="div"
                        count={data.data.length}
                        page={halamanAman}
                        rowsPerPage={BARIS_PER_HALAMAN}
                        rowsPerPageOptions={[BARIS_PER_HALAMAN]}
                        onPageChange={(_e, baru) => setHalaman(baru)}
                        labelDisplayedRows={({ from, to, count }) => `${from} sampai ${to} dari ${count}`}
                      />
                    )}
                  </>
                )}
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
                  1 JP = satu jam pelajaran pada jadwal. Hitungan memakai jadwal yang berlaku sekarang, jadi jadwal yang diubah di
                  tengah semester juga mengubah hitungan tanggal sebelumnya. Urutan menurut nama, bukan peringkat.
                </Typography>
              </KartuBagian>
            </>
          );
        }}
      </KerangkaLaporan>
    </Box>
  );
};

LaporanRealisasi.propTypes = {
  peran: PropTypes.oneOf(Object.keys(PERAN)).isRequired,
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  semesterId: PropTypes.string,
  tingkatId: PropTypes.number,
};

export default LaporanRealisasi;
