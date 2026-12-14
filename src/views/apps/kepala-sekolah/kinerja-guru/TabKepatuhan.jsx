// Tab Kepatuhan Harian (40.2): satu permintaan per tanggal. Hari berjalan baru terlihat sesudah pencatatan sesudah
// jam pulang; "belum dicatat" adalah keadaan normal, bukan galat.
import { inisialNama } from 'src/apps/admin-sekolah/sesi/aturan';
import { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import {
  Alert, Box, Button, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography,
} from '@mui/material';
import PemilihTanggal from 'src/components/forms/pemilih/PemilihTanggal';
import { tanggalKeYMD, ymdKeTanggal } from 'src/components/forms/pemilih/formatPemilih';
import axiosInstance from 'src/utils/axiosInstance';
import { formatTanggal } from 'src/apps/agenda-akademik/aturanAgenda';
import { CAKUPAN_KINERJA, infoGalatKinerja, opsiKepatuhan } from 'src/apps/kepala-sekolah/apiKinerjaGuru';
import { BATAS_TANGGAL } from 'src/apps/kepala-sekolah/aturanKepalaSekolah';
import { pesanTanggalKepatuhan, susunKepatuhan } from 'src/apps/kepala-sekolah/aturanKinerjaGuru';
import { useArahkanAksesKinerjaDitolak } from 'src/apps/kepala-sekolah/usePenggunaKepsek';
import usePulihkanFokusSesudahMemuat from 'src/apps/kepala-sekolah/usePulihkanFokusSesudahMemuat';
import CakupanTidakTerverifikasi from 'src/apps/kepala-sekolah/komponen/CakupanTidakTerverifikasi';
import ChipTema from 'src/apps/kepala-sekolah/komponen/ChipTema';
import KartuTab from './KartuTab';

import KakiDaftar from './KakiDaftar';
import { useBarisTampil } from './useBarisTampil';
const Penanda = ({ baris }) => (
  <ChipTema label={baris.penanda} warna={baris.final ? 'success' : 'warning'} />
);
Penanda.propTypes = { baris: PropTypes.shape({ final: PropTypes.bool, penanda: PropTypes.string }).isRequired };

const IsiKepatuhan = ({ isi, tanggal }) => {
  const kaki = useBarisTampil(isi.baris);
  return (
  <>
    {isi.keadaan !== 'ok' && (
      <Alert severity="info" sx={{ mb: 1.5 }}>
        <Box component="span" sx={{ display: 'block' }}>{isi.pesan}</Box>
        {isi.keadaan === 'libur' && isi.labelHari && (
          <Box component="span" sx={{ display: 'block', mt: 0.5 }}>{`Keterangan hari: ${isi.labelHari}.`}</Box>
        )}
      </Alert>
    )}
    {isi.keadaan === 'ok' && isi.baris.length === 0 && <Typography variant="body2">{isi.pesan}</Typography>}
    {isi.keadaan === 'ok' && isi.baris.length > 0 && (
      <>
        {isi.adaBelumFinal && (
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
            Baris bertanda Belum final masih dapat berubah sampai batas finalisasi hari itu tercapai.
          </Typography>
        )}
        {/* Lebar sempit: kartu bertumpuk, tanpa gulir mendatar pada halaman. */}
        <Box component="ul" sx={{ display: { xs: 'grid', md: 'none' }, gap: 1.5, m: 0, p: 0, listStyle: 'none' }}>
          {kaki.tampil.map((b) => (
            <Box component="li" key={b.kunci} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: '8px', p: 1.5, display: 'grid', gap: 0.75 }}>
              <Typography variant="subtitle2" fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>{b.nama}</Typography>
              <Typography variant="body2">{`Slot mengajar: ${b.teksSlot}`}</Typography>
              <Typography variant="body2">{`Absensi terisi: ${b.teksAbsensi}`}</Typography>
              <Typography variant="body2">{`Jurnal terisi: ${b.teksJurnal}`}</Typography>
              <Box><Penanda baris={b} /></Box>
            </Box>
          ))}
        </Box>
        <TableContainer sx={{ display: { xs: 'none', md: 'block' }, maxWidth: '100%' }}>
          <Table size="small">
            <Box component="caption" sx={{ textAlign: 'left', color: 'text.secondary', typography: 'body2', pb: 1 }}>
              {`Kepatuhan guru pada ${formatTanggal(tanggal)}`}
            </Box>
            <TableHead>
              <TableRow>
                <TableCell scope="col" sx={{ fontWeight: 600 }}>Guru</TableCell>
                <TableCell scope="col" align="right" sx={{ fontWeight: 600 }}>Slot</TableCell>
                <TableCell scope="col" align="right" sx={{ fontWeight: 600 }}>Absensi terisi</TableCell>
                <TableCell scope="col" align="right" sx={{ fontWeight: 600 }}>Jurnal terisi</TableCell>
                <TableCell scope="col" sx={{ fontWeight: 600 }}>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {kaki.tampil.map((b) => (
                <TableRow key={b.kunci}>
                  <TableCell component="th" scope="row" className="kg-nm" data-ini={inisialNama(b.nama)} sx={{ overflowWrap: 'anywhere', fontWeight: 400 }}>{b.nama}</TableCell>
                  <TableCell align="right">{b.teksSlot}</TableCell>
                  <TableCell align="right">{b.teksAbsensi}</TableCell>
                  <TableCell align="right">{b.teksJurnal}</TableCell>
                  <TableCell><Penanda baris={b} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
          <KakiDaftar {...kaki} />
      </>
    )}
    <CakupanTidakTerverifikasi baris={isi.cakupan} />
  </>
  );
};
IsiKepatuhan.propTypes = { isi: PropTypes.object.isRequired, tanggal: PropTypes.string };

const TabKepatuhan = ({ userId, hariIni, jabatanKecil }) => {
  // Tanggal dipilih sebagai draf; permintaan baru hanya dikirim lewat "Terapkan tanggal". Mengetik tidak memicu permintaan.
  const [draf, setDraf] = useState(hariIni);
  const [tanggal, setTanggal] = useState(hariIni);
  const galatTanggal = pesanTanggalKepatuhan(draf, hariIni);
  const judulHasil = useRef(null);
  const kueri = useQuery(opsiKepatuhan({
    klien: axiosInstance, userId, tanggal, hariIni,
  }));
  useArahkanAksesKinerjaDitolak(jabatanKecil, kueri.error);
  const wadah = usePulihkanFokusSesudahMemuat(kueri.isFetching, judulHasil);
  const info = infoGalatKinerja(kueri);

  return (
    <Box ref={wadah}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 1.5, mb: 2 }}>
        <Box sx={{ width: { xs: '100%', sm: 220 } }}>
          <PemilihTanggal
            id="kepatuhan-tanggal"
            name="tanggal"
            label="Tanggal"
            value={ymdKeTanggal(draf) ?? null}
            onChange={(nilai) => setDraf(tanggalKeYMD(nilai))}
            disabled={kueri.isFetching}
            minDate={ymdKeTanggal(BATAS_TANGGAL.min)}
            maxDate={ymdKeTanggal(hariIni)}
            error={galatTanggal !== null}
            helperText={galatTanggal ?? undefined}
          />
        </Box>
        <Box sx={{ pt: { sm: 0.5 } }}>
          <Button
            variant="contained"
            onClick={() => setTanggal(draf)}
            disabled={kueri.isFetching || galatTanggal !== null || draf === tanggal}
          >
            Terapkan tanggal
          </Button>
        </Box>
      </Box>
      {info?.letak === 'kontrol' && <Alert severity="warning" sx={{ mb: 2 }}>{info.pesan}</Alert>}
      <KartuTab
        judul="Kepatuhan guru per hari"
        kueri={kueri}
        cakupan={CAKUPAN_KINERJA.kepatuhan}
        kontrolDiTab
        refJudul={judulHasil}
        jabatanKecil={jabatanKecil}
        anak={(data, meta) => <IsiKepatuhan isi={susunKepatuhan({ data, meta })} tanggal={tanggal} />}
      />
    </Box>
  );
};

TabKepatuhan.propTypes = { userId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]), hariIni: PropTypes.string.isRequired, jabatanKecil: PropTypes.string };

export default TabKepatuhan;
