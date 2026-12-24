// Isi satu daftar guru pengganti beserta keadaan memuat, galat, data usang, dan kosongnya.
import PropTypes from 'prop-types';
import { Box, Button, Skeleton, Typography } from '@mui/material';
import SemesterKosong from 'src/components/semester-kosong/SemesterKosong';
import { adalahTanpaSemesterAktif } from '../../../utils/semesterKosong.js';
import { DataUsang } from '../dasbor/umum/Kartu.jsx';
import Kosong from '../dasbor/umum/Kosong.jsx';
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

export default IsiDaftar;
