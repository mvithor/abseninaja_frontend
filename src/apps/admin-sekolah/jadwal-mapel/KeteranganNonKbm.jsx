import { Link as RouterLink } from "react-router-dom";
import { Link, Typography } from "@mui/material";

/** Menjelaskan mengapa bidang guru dan mata pelajaran tidak ada pada jam non-KBM. */
const KeteranganNonKbm = () => (
  <Typography variant="body2" color="text.secondary" role="status">
    Guru dan mata pelajaran hanya bisa diisi pada jam berkategori KBM.{" "}
    <Link component={RouterLink} to="/dashboard/admin-sekolah/kategori-waktu">
      Lihat kategori waktu
    </Link>
  </Typography>
);

export default KeteranganNonKbm;
