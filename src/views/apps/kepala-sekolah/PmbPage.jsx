// PMB menurut rancangan (fungsi pm*): kartu per gelombang, kelengkapan per jenis dokumen, perlu perhatian, dan pendaftar baru per
// hari, semuanya dari satu panggilan. Kepala sekolah tidak mengingatkan panitia. "Unduh" berisi hitungan yang tampil saja.
import { useQuery } from '@tanstack/react-query';
import { Typography } from '@mui/material';
import axiosInstance from 'src/utils/axiosInstance';
import { picuUnduhBlob } from 'src/utils/unduhBerkas';
import { OPSI_KUERI, ambilPmb, kunciPmb, pesanGalatKueri } from 'src/apps/kepala-sekolah/apiKepalaSekolah';
import { CAKUPAN } from 'src/apps/kepala-sekolah/tenggat';
import useSisaTenggat from 'src/apps/kepala-sekolah/useSisaTenggat';
import { csvPmbRinci, susunPmbRinci } from 'src/apps/kepala-sekolah/aturanPmb';
import { useArahkanBilaTerlarang, usePenggunaKepsek } from 'src/apps/kepala-sekolah/usePenggunaKepsek';
import HalamanKepsek from 'src/apps/kepala-sekolah/desain/HalamanKepsek';
import Ikon from 'src/apps/kepala-sekolah/desain/Ikon';
import Kartu, { GalatKp, PESAN_TERSIMPAN } from 'src/apps/kepala-sekolah/desain/Kartu';
import KartuGelombang from 'src/views/apps/kepala-sekolah/pmb/KartuGelombang';
import KelengkapanDokumen from 'src/views/apps/kepala-sekolah/pmb/KelengkapanDokumen';
import PerluPerhatianPmb from 'src/views/apps/kepala-sekolah/pmb/PerluPerhatianPmb';
import PendaftarPerHari from 'src/views/apps/kepala-sekolah/pmb/PendaftarPerHari';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/kx2.css';
import 'src/apps/kepala-sekolah/desain/pm.css';
import 'src/apps/kepala-sekolah/desain/kg-tabel.css';

export const PESAN_PMB_KOSONG = 'Tidak ada periode PMB yang sedang berlaku';

export const PmbPage = () => {
  const { userId } = usePenggunaKepsek();
  const pmb = useQuery({
    queryKey: kunciPmb(userId),
    queryFn: ({ signal }) => ambilPmb(axiosInstance, signal),
    enabled: Boolean(userId),
    ...OPSI_KUERI,
  });
  useArahkanBilaTerlarang(pmb.error);
  // Coba lagi terkunci selama Retry-After (429 bersama, atau 503 DASHBOARD_SIBUK khusus bacaan PMB).
  const sisaTenggat = useSisaTenggat(CAKUPAN.semua, CAKUPAN.pmb);
  const isi = pmb.data ? susunPmbRinci(pmb.data) : null;
  const galat = pesanGalatKueri(pmb);

  const unduh = () => {
    // Tanda urutan byte di depan supaya spreadsheet membaca UTF-8.
    picuUnduhBlob(new Blob([String.fromCharCode(0xFEFF), csvPmbRinci(isi)], { type: 'text/csv;charset=utf-8' }), 'pmb.csv');
  };

  return (
    <HalamanKepsek judul="PMB" keterangan="Ringkasan penerimaan murid baru" kelas="kg-hal">
      <div className="ct kx">
        <div className="kepala">
          <div>
            <h1 className="ju">Penerimaan Murid Baru</h1>
          </div>
          <div className="kx-acts">
            <button type="button" className="btn" disabled={!isi?.aktif} onClick={unduh}><Ikon nama="dl" s={18} />Unduh</button>
          </div>
        </div>

        {!isi?.aktif && (
          <Kartu judul="Periode PMB" kelas="pm-card" memuat={pmb.isLoading} galat={galat} adaData={Boolean(pmb.data)} onUlang={() => pmb.refetch()} ulangDikunci={sisaTenggat} tinggiMuat={300}>
            {isi && (
              <div className="kx-ok"><span className="ico"><Ikon nama="cal" s={22} w={1.8} /></span><Typography variant="body1">{PESAN_PMB_KOSONG}</Typography></div>
            )}
          </Kartu>
        )}
        {isi?.aktif && (
          <div className="pm-sk">
            {galat && (
              <>
                <GalatKp judul="PMB belum bisa dimuat" pesan={galat} onUlang={() => pmb.refetch()} ulangDikunci={sisaTenggat} />
                <p className="kx-fo" role="status">{PESAN_TERSIMPAN}</p>
              </>
            )}
            {isi.gelombang.length > 0 && (
              <div className="pm-g3">{isi.gelombang.map((g) => <KartuGelombang key={g.id} g={g} />)}</div>
            )}
            {(isi.dokumen.length > 0 || isi.perhatian.length > 0) && (
              <div className="pm-2 b">
                {isi.dokumen.length > 0 && <KelengkapanDokumen dokumen={isi.dokumen} />}
                <PerluPerhatianPmb butir={isi.perhatian} />
              </div>
            )}
            {isi.harian && <PendaftarPerHari harian={isi.harian} />}
          </div>
        )}
      </div>
    </HalamanKepsek>
  );
};

export default PmbPage;
