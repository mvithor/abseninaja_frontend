// Kendali kepala halaman rancangan: dropdown periode (dipetakan ke dari/sampai) dan "Unduh" peringkat yang tampil.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import { Box, Button, Dialog } from '@mui/material';
import axiosInstance from 'src/utils/axiosInstance';
import { picuUnduhBlob } from 'src/utils/unduhBerkas';
import Ikon from 'src/apps/kepala-sekolah/desain/Ikon';
import Dropdown from 'src/apps/admin-sekolah/dasbor/umum/Dropdown';
import { geserTanggal } from 'src/apps/admin-sekolah/sesi/waktu';
import { opsiPeringkat } from 'src/apps/kepala-sekolah/apiKinerjaGuru';
import { rentangBawaan, rentangBolehDikirim, rentangSemester, susunPeringkat } from 'src/apps/kepala-sekolah/aturanKinerjaGuru';
import { tanggalTampil } from 'src/apps/kepala-sekolah/aturanKepalaSekolah';
import KontrolRentang from './KontrolRentang';
import { csvPeringkat, masukanPeringkat } from './aturanStrip';
import 'src/apps/kepala-sekolah/desain/ph.css';

const KepalaKinerja = ({ userId, hariIni, jabatanKecil, rentang, draf, onUbahDraf, onRentang, tampil = null }) => {
  const [periode, setPeriode] = useState('bulan');
  const [dialog, setDialog] = useState(false);
  const kueri = useQuery(opsiPeringkat({ klien: axiosInstance, userId, masukan: { ...masukanPeringkat(rentang), ...tampil }, hariIni }));
  const isi = kueri.data && !kueri.isError ? susunPeringkat(kueri.data, { jabatanKecil }) : null;

  // Opsional: tanpa awal semester yang sah (atau bila endpoint menolak), pilihan "Semester ini" tidak ada.
  const semester = useQuery({
    queryKey: ['kepala-sekolah', userId, 'referensi-semester'],
    queryFn: async ({ signal }) => (await axiosInstance.get('/api/v1/kepala-sekolah/referensi/semester', { signal }))?.data?.data ?? null,
    enabled: Boolean(userId),
    retry: false,
    staleTime: 600_000,
  });
  const rentangSem = rentangSemester(semester.data, hariIni);
  const pasang = (nilai, baru) => { setPeriode(nilai); onUbahDraf(baru); onRentang(baru); };
  const pilih = (nilai) => {
    if (nilai === 'khusus') { setDialog(true); return; }
    if (nilai === 'semester') { pasang(nilai, rentangSem); return; }
    pasang(nilai, nilai === '30' ? { dari: geserTanggal(hariIni, -29), sampai: hariIni } : rentangBawaan(hariIni));
  };
  const opsi = [
    { nilai: 'bulan', teks: 'Bulan berjalan' },
    { nilai: '30', teks: '30 hari terakhir' },
    ...(rentangSem ? [{ nilai: 'semester', teks: 'Semester ini' }] : []),
    { nilai: 'khusus', teks: periode === 'khusus' ? `${tanggalTampil(rentang.dari)} sampai ${tanggalTampil(rentang.sampai)}` : 'Rentang khusus...' },
  ].map((o) => ({ ...o, dipilih: o.nilai === periode }));
  const unduh = () => picuUnduhBlob(
    new Blob([String.fromCharCode(0xFEFF), csvPeringkat(isi, tampil?.urutan)], { type: 'text/csv;charset=utf-8' }),
    `peringkat-guru-${rentang.dari}-${rentang.sampai}.csv`,
  );

  return (
    <div className="kx-acts">
      <div className="ph-per"><Dropdown id="kg-periode" label="Periode" teks={opsi.find((o) => o.dipilih).teks} opsi={opsi} onPilih={pilih} /></div>
      <button type="button" className="btn" disabled={!isi?.baris.length} onClick={unduh}><Ikon nama="dl" s={18} />{tampil ? 'Unduh' : 'Unduh peringkat'}</button>
      <Dialog open={dialog} onClose={() => setDialog(false)} maxWidth="sm" fullWidth aria-labelledby="kg-rentang">
        <Box sx={{ p: '24px' }}>
          <Box component="h2" id="kg-rentang" sx={{ m: 0, mb: 1.5, fontSize: '18px', fontWeight: 600 }}>Rentang khusus</Box>
          <KontrolRentang
            idAwalan="kinerja" draf={draf} hariIni={hariIni} onUbah={onUbahDraf} terkunci={kueri.isFetching} rentangTerapan={rentang}
            onTerapkan={() => { if (rentangBolehDikirim(draf, hariIni)) { pasang('khusus', { dari: draf.dari, sampai: draf.sampai }); setDialog(false); } }}
            onSetelUlang={() => { pasang('bulan', rentangBawaan(hariIni)); setDialog(false); }}
          />
          <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}><Button color="inherit" onClick={() => setDialog(false)}>Batal</Button></Box>
        </Box>
      </Dialog>
    </div>
  );
};

KepalaKinerja.propTypes = {
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]), hariIni: PropTypes.string.isRequired, jabatanKecil: PropTypes.string,
  rentang: PropTypes.object.isRequired, draf: PropTypes.object.isRequired, onUbahDraf: PropTypes.func.isRequired, onRentang: PropTypes.func.isRequired, tampil: PropTypes.object,
};

export default KepalaKinerja;
