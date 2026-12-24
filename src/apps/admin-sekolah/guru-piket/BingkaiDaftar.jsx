// Bingkai halaman guru piket menurut halaman Pengumuman: judul, tombol utama, dan satu kartu daftar beserta keadaan
// memuat, galat, data usang, dan kosongnya.
import PropTypes from 'prop-types';
import { Box, Button, Skeleton, Typography } from '@mui/material';
import SemesterKosong from 'src/components/semester-kosong/SemesterKosong';
import { adalahTanpaSemesterAktif } from '../../../utils/semesterKosong.js';
import Kartu, { DataUsang } from '../dasbor/umum/Kartu.jsx';
import Kosong from '../dasbor/umum/Kosong.jsx';
import { PONSEL } from '../dasbor/umum/layar.js';
import { pesanMuat } from './api.js';
import { useLayar } from 'src/portals/konteksLayar';

const TINGGI = 240;

/** `children(data)` hanya dipanggil bila daftarnya berisi. */
const IsiDaftar = ({ kueri, kosong, children }) => {
  const { data, error, refetch } = kueri;
  const layar = useLayar('guru-piket');
  if (data) {
    return (
      <>
        {error && <DataUsang onUlang={() => refetch()} />}
        {data.length ? children(data) : <Kosong {...kosong} />}
      </>
    );
  }
  if (adalahTanpaSemesterAktif(error)) return <SemesterKosong peran={layar.waka ? 'guru' : 'admin'} ringkas />;
  if (error) {
    return (
      <Box role="alert" sx={{ minHeight: TINGGI, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1, textAlign: 'center' }}>
        <Typography variant="body2" color="textSecondary">{pesanMuat(error)}</Typography>
        <Button size="small" variant="outlined" onClick={() => refetch()} sx={{ minHeight: 44 }}>Coba lagi</Button>
      </Box>
    );
  }
  return <Skeleton variant="rounded" height={TINGGI} aria-label="Memuat daftar" />;
};
IsiDaftar.propTypes = {
  kueri: PropTypes.shape({ data: PropTypes.array, error: PropTypes.object, refetch: PropTypes.func }).isRequired,
  kosong: PropTypes.object.isRequired,
  children: PropTypes.func.isRequired,
};

const BingkaiDaftar = ({ judul, keterangan, tombol, onTombol, judulKartu, idJudul, aksiKartu, sebelum, children }) => (
  <Box sx={{ display: 'flex', flexDirection: 'column', gap: '28px', [PONSEL]: { gap: '18px' } }}>
    <Box component="header" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 2 }}>
      <Box sx={{ minWidth: 0, flex: '1 1 280px' }}>
        <Typography variant="h2" component="h1">{judul}</Typography>
        <Typography variant="body2" color="textSecondary" sx={{ mt: 0.5 }}>{keterangan}</Typography>
      </Box>
      {tombol && (
        <Box sx={{ display: 'flex', [PONSEL]: { width: '100%', '& .MuiButton-root': { width: '100%' } } }}>
          <Button variant="contained" color="primary" aria-haspopup="dialog" onClick={onTombol} sx={{ minHeight: 44, whiteSpace: 'nowrap' }}>
            {tombol}
          </Button>
        </Box>
      )}
    </Box>

    {sebelum}

    <Kartu judul={judulKartu} idJudul={idJudul} aksi={aksiKartu}>{children}</Kartu>
  </Box>
);

BingkaiDaftar.propTypes = {
  judul: PropTypes.string.isRequired,
  keterangan: PropTypes.string.isRequired,
  tombol: PropTypes.string,
  onTombol: PropTypes.func,
  judulKartu: PropTypes.string.isRequired,
  idJudul: PropTypes.string.isRequired,
  aksiKartu: PropTypes.node,
  /** Isi di antara judul halaman dan kartu daftar. */
  sebelum: PropTypes.node,
  children: PropTypes.node.isRequired,
};

export { IsiDaftar };
export default BingkaiDaftar;
