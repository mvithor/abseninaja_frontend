// Tab Tugas dan Penilaian (40.5): satu permintaan per rentang. Hanya hitungan, tanpa identitas murid.
import { inisialNama } from 'src/apps/admin-sekolah/sesi/aturan';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import {
  Alert, Box, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography,
} from '@mui/material';
import axiosInstance from 'src/utils/axiosInstance';
import { useRef } from 'react';
import { CAKUPAN_KINERJA, infoGalatKinerja, opsiTugasPenilaian } from 'src/apps/kepala-sekolah/apiKinerjaGuru';
import { susunTugasPenilaian } from 'src/apps/kepala-sekolah/aturanKinerjaGuru';
import { useArahkanAksesKinerjaDitolak } from 'src/apps/kepala-sekolah/usePenggunaKepsek';
import usePulihkanFokusSesudahMemuat from 'src/apps/kepala-sekolah/usePulihkanFokusSesudahMemuat';
import CakupanTidakTerverifikasi from 'src/apps/kepala-sekolah/komponen/CakupanTidakTerverifikasi';
import KartuTab from './KartuTab';
import KontrolRentang from './KontrolRentang';
import KeteranganPeriode from './KeteranganPeriode';

const Ukuran = ({ judul, ukuran }) => (
  <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: '8px', p: 1.5 }}>
    <Typography variant="caption" color="text.secondary" display="block">{judul}</Typography>
    <Typography variant="h6" fontWeight={600} color={ukuran.berlaku ? 'text.primary' : 'text.secondary'}>{ukuran.teks}</Typography>
  </Box>
);
Ukuran.propTypes = { judul: PropTypes.string.isRequired, ukuran: PropTypes.object.isRequired };

const IsiTugasPenilaian = ({ isi }) => (
  <>
    <KeteranganPeriode periode={isi.periode} />
    {isi.keadaan !== 'ada' && isi.pesan && <Alert severity="info" sx={{ mb: 1.5 }}>{isi.pesan}</Alert>}
    {isi.keadaan === 'ada' && (
      <Box sx={{ display: 'grid', gap: 2 }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 1.5 }}>
          <Ukuran judul="Kelengkapan tugas (seluruh sekolah)" ukuran={isi.tugas} />
          <Ukuran judul="Kelengkapan penilaian (seluruh sekolah)" ukuran={isi.penilaian} />
        </Box>
        <Typography variant="caption" color="text.secondary">
          Tugas dihitung dinilai bila ada pengumpulan dan semua pengumpulan sudah berskor. Penilaian dihitung dari nilai terisi
          dibagi anggota kelas pada tanggal penilaian. Hanya hitungan, tanpa identitas murid.
        </Typography>
        {isi.baris.length === 0 && <Typography variant="body2">Belum ada guru dengan tugas atau penilaian pada rentang ini.</Typography>}
        {isi.baris.length > 0 && (
          <>
            <Box component="ul" sx={{ display: { xs: 'grid', md: 'none' }, gap: 1.5, m: 0, p: 0, listStyle: 'none' }}>
              {isi.baris.map((b) => (
                <Box component="li" key={b.kunci} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: '8px', p: 1.5, display: 'grid', gap: 0.5 }}>
                  <Typography variant="subtitle2" fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>{b.nama}</Typography>
                  <Typography variant="body2">{`Tugas: ${b.tugas.teks}`}</Typography>
                  <Typography variant="body2">{`Penilaian: ${b.penilaian.teks}`}</Typography>
                </Box>
              ))}
            </Box>
            <TableContainer sx={{ display: { xs: 'none', md: 'block' }, maxWidth: '100%' }}>
              <Table size="small">
                <Box component="caption" sx={{ textAlign: 'left', color: 'text.secondary', typography: 'body2', pb: 1 }}>
                  Kelengkapan tugas dan penilaian per guru
                </Box>
                <TableHead>
                  <TableRow>
                    <TableCell scope="col" sx={{ fontWeight: 600 }}>Guru</TableCell>
                    <TableCell scope="col" sx={{ fontWeight: 600 }}>Tugas</TableCell>
                    <TableCell scope="col" sx={{ fontWeight: 600 }}>Penilaian</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {isi.baris.map((b) => (
                    <TableRow key={b.kunci}>
                      <TableCell component="th" scope="row" className="kg-nm" data-ini={inisialNama(b.nama)} sx={{ overflowWrap: 'anywhere', fontWeight: 400 }}>{b.nama}</TableCell>
                      <TableCell>{b.tugas.teks}</TableCell>
                      <TableCell>{b.penilaian.teks}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </>
        )}
      </Box>
    )}
    <CakupanTidakTerverifikasi baris={isi.cakupan} />
  </>
);
IsiTugasPenilaian.propTypes = { isi: PropTypes.object.isRequired };

const TabTugasPenilaian = ({
  userId, hariIni, rentang, draf, onUbahDraf, onTerapkan, onSetelUlang, jabatanKecil,
}) => {
  const masukan = { dari: rentang.dari, sampai: rentang.sampai };
  const kueri = useQuery(opsiTugasPenilaian({
    klien: axiosInstance, userId, masukan, hariIni,
  }));
  useArahkanAksesKinerjaDitolak(jabatanKecil, kueri.error);
  const judulHasil = useRef(null);
  const wadah = usePulihkanFokusSesudahMemuat(kueri.isFetching, judulHasil);
  const info = infoGalatKinerja(kueri);
  return (
    <Box ref={wadah}>
      <KontrolRentang
        idAwalan="tugas-penilaian"
        draf={draf}
        rentangTerapan={rentang}
        hariIni={hariIni}
        terkunci={kueri.isFetching}
        onUbah={onUbahDraf}
        onTerapkan={onTerapkan}
        onSetelUlang={onSetelUlang}
      />
      {info?.letak === 'kontrol' && <Alert severity="warning" sx={{ mb: 2 }}>{info.pesan}</Alert>}
      <KartuTab
        judul="Tugas dan penilaian"
        kueri={kueri}
        cakupan={CAKUPAN_KINERJA.tugasPenilaian}
        kontrolDiTab
        refJudul={judulHasil}
        jabatanKecil={jabatanKecil}
        tinggiMuat={200}
        anak={(data, meta) => <IsiTugasPenilaian isi={susunTugasPenilaian({ data, meta })} />}
      />
    </Box>
  );
};

TabTugasPenilaian.propTypes = {
  userId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  hariIni: PropTypes.string.isRequired,
  rentang: PropTypes.shape({ dari: PropTypes.string, sampai: PropTypes.string }).isRequired,
  draf: PropTypes.shape({ dari: PropTypes.string, sampai: PropTypes.string }).isRequired,
  onUbahDraf: PropTypes.func.isRequired,
  onTerapkan: PropTypes.func.isRequired,
  onSetelUlang: PropTypes.func.isRequired,
  jabatanKecil: PropTypes.string,
};

export default TabTugasPenilaian;
