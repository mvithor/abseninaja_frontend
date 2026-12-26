import HalamanWaka from "src/apps/waka-kurikulum/tampilan/HalamanWaka";
import DasborWaka from "src/apps/waka-kurikulum/dasbor/DasborWaka";

// Dashboard Waka Kurikulum: antrean kerja perangkat ajar.
const DashboardWakaKurikulum = () => (
  <HalamanWaka
    judul="Dashboard Waka Kurikulum"
    keterangan="Dashboard Waka Kurikulum"
    kelas="wk-dasbor"
  >
    <DasborWaka />
  </HalamanWaka>
);

export default DashboardWakaKurikulum;
