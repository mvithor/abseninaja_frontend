import { useNavigate, useParams } from 'react-router-dom';
import HalamanWaka from 'src/apps/waka-kurikulum/tampilan/HalamanWaka';
import KepalaHalaman from 'src/apps/waka-kurikulum/tampilan/KepalaHalaman';
import DialogValidasi from 'src/apps/waka-kurikulum/validasi/DialogValidasi';
import { urlDetailGuru } from 'src/apps/waka-kurikulum/validasi/kanalValidasi';
import { useSemesterTerpilih } from 'src/components/perangkat-ajar/useSemesterTerpilih';
import { WAKA_API } from 'src/components/perangkat-ajar/perangkatAjarConfig';

// Rute validasi satu dokumen perangkat ajar, dibuka langsung atau di tab baru (dari dashboard Waka): pop up validasi yang
// sama dengan halaman rincian guru, tampil di atas halaman.
const ValidasiPerangkatAjar = () => {
  const { guruId, dokumenId } = useParams();
  const navigate = useNavigate();
  const {
    semesterId, isArsip, isLoading: isSemesterLoading, isError: isSemesterError, luring: semesterLuring, refetch: muatSemester,
  } = useSemesterTerpilih(WAKA_API);
  const kembali = urlDetailGuru(guruId, semesterId);

  // Tab ini dibuka lewat window.open, jadi biasanya bisa ditutup oleh skrip. Bila tidak (mis. dibuka
  // manual dari bilah alamat), kembali ke detail guru.
  const tutupTab = () => {
    window.close();
    setTimeout(() => navigate(kembali), 300);
  };

  return (
    <HalamanWaka judul="Validasi Perangkat Ajar | Waka Kurikulum" keterangan="Validasi perangkat ajar guru">
      <KepalaHalaman judul="Validasi Perangkat Ajar" />
      <DialogValidasi
        guruId={guruId}
        dokumenId={dokumenId}
        semesterId={semesterId}
        isArsip={isArsip}
        memuatSemester={isSemesterLoading}
        semesterGagal={!semesterId && Boolean(isSemesterError || semesterLuring)}
        onUlangSemester={muatSemester}
        urlKembali={kembali}
        onTutup={tutupTab}
      />
    </HalamanWaka>
  );
};

export default ValidasiPerangkatAjar;
