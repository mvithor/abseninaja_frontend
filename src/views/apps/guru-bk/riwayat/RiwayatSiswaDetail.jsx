import { useParams } from "react-router-dom";
import HalamanRiwayat from "src/apps/guru-bk/riwayat/HalamanRiwayat";

// Rute `:siswaId`: halaman yang sama dengan daftar, dengan murid itu yang terpilih.
const RiwayatSiswaDetail = () => {
  const { siswaId } = useParams();
  return <HalamanRiwayat siswaId={siswaId} />;
};

export default RiwayatSiswaDetail;
