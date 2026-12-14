// Kotak catatan di bawah kartu dan "Catatan data": periode, data yang tidak terverifikasi, dan cara menghitung.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import { Box, Button, Dialog } from '@mui/material';
import axiosInstance from 'src/utils/axiosInstance';
import Ikon from 'src/apps/kepala-sekolah/desain/Ikon';
import { opsiPeringkat } from 'src/apps/kepala-sekolah/apiKinerjaGuru';
import { susunPeringkat } from 'src/apps/kepala-sekolah/aturanKinerjaGuru';
import CakupanTidakTerverifikasi from 'src/apps/kepala-sekolah/komponen/CakupanTidakTerverifikasi';
import KeteranganPeriode from './KeteranganPeriode';
import { PanelCara } from './TabPeringkat';
import { masukanPeringkat } from './aturanStrip';

const CatatanKinerja = ({ userId, hariIni, jabatanKecil, rentang }) => {
  const [buka, setBuka] = useState(false);
  const kueri = useQuery(opsiPeringkat({ klien: axiosInstance, userId, masukan: masukanPeringkat(rentang), hariIni }));
  const isi = kueri.data && !kueri.isError ? susunPeringkat(kueri.data, { jabatanKecil }) : null;
  return (
    <div className="kx-nt">
      <Ikon nama="info" />
      <span>
        Angka ini bahan pembinaan, tidak dimaksudkan sebagai dasar sanksi. Dihitung dari hari yang tercatat; hari tanpa isian
        guru sama sekali dan slot yang diisi guru lain tidak dihitung.{' '}
        <button type="button" className="kx-lk" onClick={() => setBuka(true)}>Catatan data</button>
      </span>
      <Dialog open={buka} onClose={() => setBuka(false)} maxWidth="sm" fullWidth aria-labelledby="kg-catatan">
        <Box sx={{ p: '24px' }}>
          <Box component="h2" id="kg-catatan" sx={{ m: 0, mb: 1.5, fontSize: '18px', fontWeight: 600 }}>Catatan data</Box>
          {isi ? (
            <>
              <KeteranganPeriode periode={isi.periode} />
              <CakupanTidakTerverifikasi baris={isi.cakupan} />
              <PanelCara cara={isi.caraHitung} />
            </>
          ) : <p>Catatan belum dapat dimuat.</p>}
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}><Button color="inherit" onClick={() => setBuka(false)}>Tutup</Button></Box>
        </Box>
      </Dialog>
    </div>
  );
};

CatatanKinerja.propTypes = {
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]), hariIni: PropTypes.string.isRequired, jabatanKecil: PropTypes.string, rentang: PropTypes.object.isRequired,
};

export default CatatanKinerja;
