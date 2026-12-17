// Saringan riwayat jurnal setara ponsel: pencarian materi, pilihan waktu, semester, bulan, dan tanggal. Susunan
// memakai bilah penyaring portal guru (`gp-tool`) dan isian baku Laporan Kalender.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { Box, MenuItem } from '@mui/material';
import CustomTextField from 'src/components/forms/theme-elements/CustomTextField';
import PemilihTanggal from 'src/components/forms/pemilih/PemilihTanggal';
import { tanggalKeYMD, ymdKeTanggal } from 'src/components/forms/pemilih/formatPemilih';
import IkonGuru from '../desain/IkonGuru';
import { opsiBulan, PILIHAN_SEMESTER, PILIHAN_WAKTU, SARINGAN_SERVER_KOSONG, tanggalSaringan } from './aturanRiwayat';

const PILIH = { select: { displayEmpty: true }, inputLabel: { shrink: true } };

const ToolbarRiwayat = ({ saringan, hariIni, onUbah }) => {
  const { waktu, tanggal, bulan, semester, cari } = saringan;
  // Isian tanggal yang belum lengkap tetap di layar; diganti hanya bila tanggal saringan berubah.
  const [isian, setIsian] = useState(() => ({ asal: tanggal, nilai: ymdKeTanggal(tanggal) }));
  // Ketikan sebagian disimpan isian itu sendiri, jadi Reset memasangnya ulang.
  const [pasangKe, setPasangKe] = useState(0);
  if (isian.asal !== tanggal) setIsian({ asal: tanggal, nilai: ymdKeTanggal(tanggal) });
  const ubahTanggal = (nilai) => {
    const diketik = tanggalSaringan(tanggalKeYMD(nilai));
    // Ketikan dapat melewati batas kalender; tanggal sesudah hari ini tidak dikirim.
    const sah = diketik <= hariIni ? diketik : '';
    setIsian((lama) => ({ asal: nilai === null ? '' : sah || lama.asal, nilai }));
    if (nilai === null || sah) onUbah({ tanggal: sah });
  };

  const reset = () => {
    setIsian({ asal: '', nilai: null });
    setPasangKe((n) => n + 1);
    onUbah({ ...SARINGAN_SERVER_KOSONG });
  };

  const daftarBulan = opsiBulan(hariIni);
  // Bulan dari alamat yang di luar dua belas bulan terakhir tetap punya pilihannya.
  if (bulan && !daftarBulan.some(([k]) => k === bulan)) daftarBulan.push([bulan, bulan]);
  const adaSaringan = Boolean(waktu || tanggal || bulan || semester);

  return (
    <Box sx={{ display: 'grid', gap: 1.5, minWidth: 0 }}>
      <div className="gp-tool">
        <label className="pg-q">
          <span className="vh">Cari materi</span>
          <IkonGuru nama="search" s={18} />
          <input type="search" placeholder="Cari materi" value={cari} autoComplete="off" onChange={(e) => onUbah({ cari: e.target.value })} />
        </label>
        <div className="kx-seg gr-fl" role="group" aria-label="Waktu">
          <button type="button" aria-pressed={!waktu && !tanggal && !bulan} onClick={() => onUbah({ waktu: '', tanggal: '', bulan: '' })}>Semua</button>
          {PILIHAN_WAKTU.map(([k, label]) => (
            <button key={k} type="button" aria-pressed={waktu === k} onClick={() => onUbah({ waktu: k })}>{label}</button>
          ))}
        </div>
      </div>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
        <Box sx={{ width: { xs: '100%', sm: 210 } }}>
          <CustomTextField
            select fullWidth id="riw-semester" label="Semester" value={semester}
            onChange={(e) => onUbah({ semester: e.target.value })} slotProps={PILIH}
          >
            <MenuItem value="">Semester berjalan</MenuItem>
            {PILIHAN_SEMESTER.map(([k, label]) => <MenuItem key={k} value={k}>{label}</MenuItem>)}
          </CustomTextField>
        </Box>
        <Box sx={{ width: { xs: '100%', sm: 210 } }}>
          <CustomTextField
            select fullWidth id="riw-bulan" label="Bulan" value={bulan}
            onChange={(e) => onUbah({ bulan: e.target.value })} slotProps={PILIH}
          >
            <MenuItem value="">Semua bulan</MenuItem>
            {daftarBulan.map(([k, label]) => <MenuItem key={k} value={k}>{label}</MenuItem>)}
          </CustomTextField>
        </Box>
        {/* `.kp *` memakai border-box; isian MUI dihitung content-box, tanpa ini tingginya menyusut. */}
        <Box sx={{ width: { xs: '100%', sm: 210 }, '& input': { boxSizing: 'content-box' } }}>
          <PemilihTanggal key={pasangKe} id="riw-tanggal" label="Tanggal" value={isian.nilai} onChange={ubahTanggal} maxDate={ymdKeTanggal(hariIni)} />
        </Box>
        {adaSaringan && <button type="button" className="btn-s" onClick={reset}>Reset saringan</button>}
      </Box>
    </Box>
  );
};

ToolbarRiwayat.propTypes = {
  saringan: PropTypes.shape({
    waktu: PropTypes.string, tanggal: PropTypes.string, bulan: PropTypes.string, semester: PropTypes.string, cari: PropTypes.string,
  }).isRequired,
  hariIni: PropTypes.string.isRequired,
  onUbah: PropTypes.func.isRequired,
};

export default ToolbarRiwayat;
