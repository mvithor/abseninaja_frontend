// Tab Peringkat (40.3): satu permintaan per halaman peringkat (50 baris). Peringkat dan nilai dihitung server; layar ini
// hanya menata. Tanpa ekspor, cetak, salin semua, atau tindak lanjut dari peringkat.
import { inisialNama } from 'src/apps/admin-sekolah/sesi/aturan';
import { useId, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import {
  Alert, Box, Button, Collapse, MenuItem, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography,
} from '@mui/material';
import axiosInstance from 'src/utils/axiosInstance';
import {
  CAKUPAN_KINERJA, infoGalatKinerja, opsiPeringkat,
} from 'src/apps/kepala-sekolah/apiKinerjaGuru';
import {
  BATAS_BARIS_PERINGKAT, KOMPONEN_PERINGKAT, PESAN_PERINGKAT, URUTAN_PERINGKAT, komponenAman, komponenTampil, susunPeringkat, urutanAman,
} from 'src/apps/kepala-sekolah/aturanKinerjaGuru';
import { useArahkanAksesKinerjaDitolak } from 'src/apps/kepala-sekolah/usePenggunaKepsek';
import usePulihkanFokusSesudahMemuat from 'src/apps/kepala-sekolah/usePulihkanFokusSesudahMemuat';
import CakupanTidakTerverifikasi from 'src/apps/kepala-sekolah/komponen/CakupanTidakTerverifikasi';
import ChipTema from 'src/apps/kepala-sekolah/komponen/ChipTema';
import KartuTab from './KartuTab';
import SebaranNilai from './SebaranNilai';
import { susunGabungan } from 'src/apps/kepala-sekolah/ringkasan/aturanK1';
import KontrolRentang from './KontrolRentang';
import KeteranganPeriode from './KeteranganPeriode';

const WARNA_STATUS = Object.freeze({ terperingkat: 'success', belum_cukup_data: 'warning', dikecualikan: 'grey.500' });

const SelStatus = ({ baris }) => (
  <Box sx={{ display: 'grid', gap: 0.5, justifyItems: 'start' }}>
    <ChipTema label={baris.statusLabel} warna={WARNA_STATUS[baris.status] ?? 'grey.500'} />
    {baris.keterangan && <Typography variant="caption" color="text.secondary">{baris.keterangan}</Typography>}
  </Box>
);
SelStatus.propTypes = { baris: PropTypes.object.isRequired };

const NilaiKomponen = ({ komponen }) => (
  <>
    <Typography variant="body2" color={komponen.berlaku ? 'text.primary' : 'text.secondary'}>{komponen.teksNilai}</Typography>
    {komponen.rincian && <Typography variant="caption" color="text.secondary" display="block">{komponen.rincian}</Typography>}
  </>
);
NilaiKomponen.propTypes = { komponen: PropTypes.object.isRequired };

const NilaiGabungan = ({ gabungan }) => (
  <>
    <Typography variant="body2" fontWeight={600}>{gabungan.teks}</Typography>
    {gabungan.teksDipakai && <Typography variant="caption" color="text.secondary" display="block">{gabungan.teksDipakai}</Typography>}
  </>
);
NilaiGabungan.propTypes = { gabungan: PropTypes.object.isRequired };

const DaftarKartu = ({ baris }) => (
  <Box component="ul" sx={{ display: { xs: 'grid', md: 'none' }, gap: 1.5, m: 0, p: 0, listStyle: 'none' }}>
    {baris.map((b, urut) => (
      <Box component="li" key={`${b.nama}-${urut}`} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: '8px', p: 1.5, display: 'grid', gap: 1 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, alignItems: 'baseline' }}>
          <Typography variant="subtitle2" fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>{b.nama}</Typography>
          <Typography variant="body2" sx={{ flexShrink: 0 }}>{`Peringkat: ${b.teksPeringkat}`}</Typography>
        </Box>
        <SelStatus baris={b} />
        <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
          <Typography variant="body2">Nilai gabungan</Typography>
          <Box sx={{ textAlign: 'right' }}><NilaiGabungan gabungan={b.gabungan} /></Box>
        </Box>
        {komponenTampil(b.komponen).map((k) => (
          <Box key={k.kunci} sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
            <Typography variant="body2">{k.label}</Typography>
            <Box sx={{ textAlign: 'right' }}><NilaiKomponen komponen={k} /></Box>
          </Box>
        ))}
      </Box>
    ))}
  </Box>
);
DaftarKartu.propTypes = { baris: PropTypes.array.isRequired };

const TabelPeringkat = ({ isi }) => (
  <TableContainer sx={{ display: { xs: 'none', md: 'block' }, maxWidth: '100%' }}>
    <Table size="small">
      <Box component="caption" sx={{ textAlign: 'left', color: 'text.secondary', typography: 'body2', pb: 1 }}>
        {`Peringkat guru menurut ${isi.labelKomponen}. Nilai 0 sampai 100; pecahan di bawah nilai adalah pembilang per penyebut.`}
      </Box>
      <TableHead>
        <TableRow>
          <TableCell scope="col" sx={{ fontWeight: 600 }}>Peringkat</TableCell>
          <TableCell scope="col" sx={{ fontWeight: 600 }}>Guru</TableCell>
          <TableCell scope="col" sx={{ fontWeight: 600 }}>Nilai gabungan</TableCell>
          {komponenTampil(isi.baris[0]?.komponen ?? []).map((k) => (
            <TableCell key={k.kunci} scope="col" sx={{ fontWeight: 600 }}>{k.label}</TableCell>
          ))}
        </TableRow>
      </TableHead>
      <TableBody>
        {isi.baris.map((b, urut) => (
          <TableRow key={`${b.nama}-${urut}`}>
            <TableCell>{b.teksPeringkat}</TableCell>
            <TableCell component="th" scope="row" className="kg-nm" data-ini={inisialNama(b.nama)} sx={{ overflowWrap: 'anywhere', fontWeight: 400, minWidth: 180 }}>
              <Typography component="span" variant="body2">{b.nama}</Typography>
              <SelStatus baris={b} />
            </TableCell>
            <TableCell><NilaiGabungan gabungan={b.gabungan} /></TableCell>
            {komponenTampil(b.komponen).map((k) => (
              <TableCell key={k.kunci}><NilaiKomponen komponen={k} /></TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </TableContainer>
);
TabelPeringkat.propTypes = { isi: PropTypes.object.isRequired };

const PanelCara = ({ cara }) => {
  const [buka, setBuka] = useState(false);
  const idPanel = useId();
  return (
    <Box sx={{ mt: 2 }}>
      <Button
        variant="outlined"
        color="inherit"
        size="small"
        aria-expanded={buka}
        aria-controls={idPanel}
        onClick={() => setBuka((n) => !n)}
      >
        {buka ? 'Sembunyikan cara menghitung' : 'Cara menghitung'}
      </Button>
      <Collapse in={buka} id={idPanel} role="region" aria-label="Cara menghitung peringkat">
        <Box sx={{ mt: 1.5, p: 1.5, border: '1px solid', borderColor: 'divider', borderRadius: '8px', display: 'grid', gap: 1 }}>
          <Typography variant="body2">{cara.bobot}</Typography>
          <Typography variant="body2">{cara.ambang}</Typography>
          <Typography variant="body2">{cara.catatan}</Typography>
          {cara.umum && <Typography variant="body2">{cara.umum}</Typography>}
          <Box component="dl" sx={{ m: 0, display: 'grid', gap: 1 }}>
            {cara.daftar.map((d) => (
              <Box key={d.kunci}>
                <Typography component="dt" variant="subtitle2" fontWeight={600}>{d.label}</Typography>
                <Typography component="dd" variant="body2" sx={{ m: 0 }}>{d.teks}</Typography>
              </Box>
            ))}
          </Box>
          {cara.versi && <Typography variant="caption" color="text.secondary">{`Versi rumus: ${cara.versi}`}</Typography>}
        </Box>
      </Collapse>
    </Box>
  );
};
PanelCara.propTypes = { cara: PropTypes.object.isRequired };

export const IsiPeringkat = ({
  isi, gabungan, halaman, memuat, onHalaman,
}) => (
  <>
    <KeteranganPeriode periode={isi.periode} />
    {isi.keadaan === 'ada' && gabungan && <SebaranNilai gabungan={gabungan} />}
    {isi.keadaan !== 'ada' && <Alert severity="info" sx={{ mb: 1.5 }}>{PESAN_PERINGKAT[isi.keadaan]}</Alert>}
    {isi.keadaan === 'ada' && (
      <>
        <Typography variant="body2" sx={{ mb: 1.5 }}>
          {`${isi.totalGuru} guru: ${isi.jumlahTerperingkat} terperingkat, ${isi.jumlahBelumCukup} data belum cukup, ${isi.jumlahDikecualikan} tidak diperingkat.`}
        </Typography>
        {isi.semuaBelumCukup && <Alert severity="info" sx={{ mb: 1.5 }}>{PESAN_PERINGKAT.belum_cukup_semua}</Alert>}
        <DaftarKartu baris={isi.baris} />
        <TabelPeringkat isi={isi} />
      </>
    )}
    {/* Pengendali halaman tetap ada pada halaman kosong di luar jangkauan (jumlah guru turun): selalu ada jalan kembali. */}
    {isi.adaPengendaliHalaman && (
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, mt: 2 }}>
        <Button variant="outlined" size="small" disabled={halaman <= 1 || memuat} onClick={() => onHalaman(halaman - 1)}>Sebelumnya</Button>
        <Typography variant="body2">{isi.teksHalaman}</Typography>
        <Button variant="outlined" size="small" disabled={!isi.adaHalamanBerikutnya || memuat} onClick={() => onHalaman(halaman + 1)}>Berikutnya</Button>
        {isi.keadaan === 'halaman_kosong' && (
          <Button variant="text" size="small" disabled={memuat} onClick={() => onHalaman(1)}>Ke halaman 1</Button>
        )}
      </Box>
    )}
    <CakupanTidakTerverifikasi baris={isi.cakupan} />
    <PanelCara cara={isi.caraHitung} />
  </>
);
IsiPeringkat.propTypes = {
  isi: PropTypes.object.isRequired, gabungan: PropTypes.object, halaman: PropTypes.number.isRequired, memuat: PropTypes.bool, onHalaman: PropTypes.func.isRequired,
};

const TabPeringkat = ({
  userId, hariIni, rentang, draf, onUbahDraf, onTerapkan, onSetelUlang, jabatanKecil,
}) => {
  const [komponen, setKomponen] = useState('gabungan');
  const [urutan, setUrutan] = useState('terbaik');
  const [halaman, setHalaman] = useState(1);
  const judulHasil = useRef(null);
  const masukan = {
    dari: rentang.dari, sampai: rentang.sampai, komponen, urutan, halaman, batas: BATAS_BARIS_PERINGKAT,
  };
  const kueri = useQuery(opsiPeringkat({
    klien: axiosInstance, userId, masukan, hariIni,
  }));
  useArahkanAksesKinerjaDitolak(jabatanKecil, kueri.error);
  const wadah = usePulihkanFokusSesudahMemuat(kueri.isFetching, judulHasil);
  const info = infoGalatKinerja(kueri);
  const terkunci = kueri.isFetching;

  const terapkan = () => { setHalaman(1); onTerapkan(); };
  const setelUlang = () => { setHalaman(1); onSetelUlang(); };

  return (
    <Box ref={wadah}>
      <KontrolRentang
        idAwalan="peringkat"
        draf={draf}
        rentangTerapan={rentang}
        hariIni={hariIni}
        terkunci={terkunci}
        onUbah={onUbahDraf}
        onTerapkan={terapkan}
        onSetelUlang={setelUlang}
      />
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, mb: 2 }}>
        <TextField
          select
          size="small"
          id="peringkat-komponen"
          label="Peringkat menurut"
          value={komponen}
          onChange={(e) => { setKomponen(komponenAman(e.target.value)); setHalaman(1); }}
          disabled={terkunci}
          sx={{ width: { xs: '100%', sm: 240 } }}
        >
          {komponenTampil(KOMPONEN_PERINGKAT).map((k) => <MenuItem key={k.nilai} value={k.nilai}>{k.label}</MenuItem>)}
        </TextField>
        <TextField
          select
          size="small"
          id="peringkat-urutan"
          label="Urutan"
          value={urutan}
          onChange={(e) => { setUrutan(urutanAman(e.target.value)); setHalaman(1); }}
          disabled={terkunci}
          sx={{ width: { xs: '100%', sm: 200 } }}
        >
          {URUTAN_PERINGKAT.map((u) => <MenuItem key={u.nilai} value={u.nilai}>{u.label}</MenuItem>)}
        </TextField>
      </Box>
      {info?.letak === 'kontrol' && <Alert severity="warning" sx={{ mb: 2 }}>{info.pesan}</Alert>}
      <KartuTab
        judul="Peringkat guru"
        kueri={kueri}
        cakupan={CAKUPAN_KINERJA.peringkat}
        kontrolDiTab
        refJudul={judulHasil}
        jabatanKecil={jabatanKecil}
        tinggiMuat={220}
        anak={(data, meta) => (
          <IsiPeringkat
            isi={susunPeringkat({ data, meta }, { komponen, jabatanKecil })}
            gabungan={susunGabungan(meta)}
            halaman={halaman}
            memuat={kueri.isFetching}
            onHalaman={setHalaman}
          />
        )}
      />
    </Box>
  );
};

TabPeringkat.propTypes = {
  userId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  hariIni: PropTypes.string.isRequired,
  rentang: PropTypes.shape({ dari: PropTypes.string, sampai: PropTypes.string }).isRequired,
  draf: PropTypes.shape({ dari: PropTypes.string, sampai: PropTypes.string }).isRequired,
  onUbahDraf: PropTypes.func.isRequired,
  onTerapkan: PropTypes.func.isRequired,
  onSetelUlang: PropTypes.func.isRequired,
  jabatanKecil: PropTypes.string,
};

export default TabPeringkat;
