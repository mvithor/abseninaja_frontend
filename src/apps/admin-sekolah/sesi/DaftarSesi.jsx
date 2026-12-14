// STUB (penulis 2): kartu hitungan, spanduk pengganti, saringan, tabel atau kartu ponsel, dan semua keadaan. Saringan
// boleh dipegang di sini (komponen ini tetap terpasang saat tanggal berganti). Kontrak props:
//   data           `{ daftar, meta }`; undefined selama memuat atau bila gagal tanpa data
//   memuat         true selama data tanggal ini belum ada dan belum gagal
//   galat          hasil `pesanGalatSesi`, null bila tidak gagal; bisa bersama `data` (penyegaran gagal)
//   onUlang        muat ulang daftar
//   tanggal        'YYYY-MM-DD' yang ditampilkan
//   hariIni        'YYYY-MM-DD' hari ini menurut server
//   onUbahTanggal  onUbahTanggal(tanggal | null); null = kembali ke hari ini
//   onBuka         onBuka(sesiId) membuka panel rincian
// Pakai `<PenandaStatus status>` dan `<TombolIngatkan sesi meta>`; aturan saringan dan kelompok dari aturan.js.
// Tanpa permintaan per baris.
import PropTypes from 'prop-types';
import { Box, Button, Typography } from '@mui/material';
import { urutkanSesi } from './aturan.js';
import PenandaStatus from './PenandaStatus.jsx';
import TombolIngatkan from './TombolIngatkan.jsx';
import { bentukGalat, bentukMeta, bentukSesi } from './bentuk.js';

const TEKS_KEADAAN = {
  libur: 'Hari libur, tidak ada sesi.',
  belum_ada_jadwal: 'Belum ada jadwal pelajaran.',
  tanpa_sesi: 'Tidak ada sesi pada tanggal ini.',
};

const DaftarSesi = ({ data, memuat, galat = null, onUlang, onBuka }) => {
  if (memuat) return <Typography role="status">Memuat sesi mengajar</Typography>;
  const peringatan = galat && (
    <Box role="alert">
      <Typography variant="body2">{galat.pesan}</Typography>
      {galat.bisaUlang && <Button variant="outlined" onClick={onUlang}>Coba lagi</Button>}
    </Box>
  );
  if (!data) return peringatan;
  const { daftar, meta } = data;
  if (meta.keadaan !== 'ada') return <Typography role="status">{TEKS_KEADAAN[meta.keadaan]}</Typography>;
  return (
    <Box>
      {peringatan}
      <Box component="ul" aria-label="Daftar sesi" sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {urutkanSesi(daftar).map((s) => (
          <Box component="li" key={s.sesiId} sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, py: 1 }}>
            <Typography variant="body2" component="span">
              {`${s.jamMulai} ${s.kelas.nama} · ${s.mapel.nama} · ${s.guru?.nama ?? '-'}`}
            </Typography>
            <PenandaStatus status={s.status} />
            <TombolIngatkan sesi={s} meta={meta} />
            <Button variant="text" onClick={() => onBuka(s.sesiId)}>Rincian</Button>
          </Box>
        ))}
      </Box>
    </Box>
  );
};

DaftarSesi.propTypes = {
  data: PropTypes.shape({ daftar: PropTypes.arrayOf(bentukSesi).isRequired, meta: bentukMeta.isRequired }),
  memuat: PropTypes.bool.isRequired,
  galat: bentukGalat,
  onUlang: PropTypes.func.isRequired,
  tanggal: PropTypes.string.isRequired,
  hariIni: PropTypes.string.isRequired,
  onUbahTanggal: PropTypes.func.isRequired,
  onBuka: PropTypes.func.isRequired,
};

export default DaftarSesi;
