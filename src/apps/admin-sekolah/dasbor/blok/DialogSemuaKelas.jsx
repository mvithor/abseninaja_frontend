// "Semua kelas": saring tingkat, cari, dan urutan, semuanya di klien dari satu jawaban.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { Box, Button, MenuItem } from '@mui/material';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import CustomTextField from 'src/components/forms/theme-elements/CustomTextField';
import { daftarTingkat, saringKelas } from '../sumber/peta.js';
import DialogDasbor from '../umum/DialogDasbor.jsx';
import { Keterangan } from '../umum/Kartu.jsx';
import PetaPanas, { LegendaPeta } from './PetaPanas.jsx';

const DialogSemuaKelas = ({ hari, kelas, hariIni, onTutup }) => {
  const [tingkatId, setTingkatId] = useState('');
  const [cari, setCari] = useState('');
  const [urut, setUrut] = useState('terbanyak');
  const tampil = saringKelas(kelas, { tingkatId, cari, urut });

  return (
    <DialogDasbor
      open
      onClose={onTutup}
      judul="Semua kelas"
      keterangan={`${tampil.length} dari ${kelas.length} kelas. Angka: murid tidak hadir.`}
      batal={<Button variant="text" onClick={onTutup}>Tutup</Button>}
    >
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2, '& > *': { flex: '1 1 140px' } }}>
        <CustomSelect size="small" displayEmpty value={tingkatId} onChange={(e) => setTingkatId(e.target.value)} inputProps={{ 'aria-label': 'Tingkat' }}>
          <MenuItem value="">Semua tingkat</MenuItem>
          {daftarTingkat(kelas).map((t) => <MenuItem key={t.id} value={t.id}>{`Tingkat ${t.nama}`}</MenuItem>)}
        </CustomSelect>
        <CustomTextField size="small" type="search" placeholder="Cari kelas" value={cari} onChange={(e) => setCari(e.target.value)} slotProps={{ htmlInput: { 'aria-label': 'Cari kelas' } }} />
        <CustomSelect size="small" value={urut} onChange={(e) => setUrut(e.target.value)} inputProps={{ 'aria-label': 'Urutan' }}>
          <MenuItem value="terbanyak">Tidak hadir terbanyak</MenuItem>
          <MenuItem value="nama">Nama kelas</MenuItem>
        </CustomSelect>
      </Box>
      {tampil.length === 0 ? <Keterangan>Tidak ada kelas yang cocok.</Keterangan> : (
        <>
          <PetaPanas hari={hari} kelas={tampil} hariIni={hariIni} judul="Murid tidak hadir per kelas per hari, semua kelas" />
          <LegendaPeta />
        </>
      )}
    </DialogDasbor>
  );
};

DialogSemuaKelas.propTypes = {
  hari: PropTypes.array.isRequired, kelas: PropTypes.array.isRequired, hariIni: PropTypes.string.isRequired, onTutup: PropTypes.func.isRequired,
};

export default DialogSemuaKelas;
