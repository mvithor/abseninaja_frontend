import { Link as RouterLink } from "react-router-dom";
import { Link, Typography } from "@mui/material";
import { useLayar } from 'src/portals/konteksLayar';

/** Menjelaskan mengapa bidang guru dan mata pelajaran tidak ada pada jam non-KBM. */
const KeteranganNonKbm = () => {
  const layar = useLayar('jadwal-mapel');
  return (
    <Typography variant="body2" color="text.secondary" role="status">
      Guru dan mata pelajaran hanya bisa diisi pada jam berkategori KBM.
      {layar.ada('kategori-waktu') && (
        <>
          {" "}
          <Link component={RouterLink} to={layar.alamat('kategori-waktu')}>
            Lihat kategori waktu
          </Link>
        </>
      )}
    </Typography>
  );
};

export default KeteranganNonKbm;
