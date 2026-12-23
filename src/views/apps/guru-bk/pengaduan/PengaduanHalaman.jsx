import { useParams } from "react-router-dom";
import HalamanBk from "src/apps/guru-bk/tampilan/HalamanBk";
import PengaduanDetail from "./PengaduanDetail";
import PengaduanList from "./PengaduanList";

// Rute /pengaduan dan /pengaduan/:id memakai komponen yang sama: papan tetap terpasang, rinciannya laci di atasnya.
const PengaduanHalaman = () => {
  const { id } = useParams();
  return (
    <HalamanBk judulPeramban="Pengaduan Anonim" keterangan="Pengaduan anonim murid">
      <PengaduanList terbuka={id} />
      {id && <PengaduanDetail key={id} />}
    </HalamanBk>
  );
};

export default PengaduanHalaman;
