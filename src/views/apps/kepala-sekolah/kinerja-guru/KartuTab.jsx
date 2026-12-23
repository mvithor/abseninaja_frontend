import PropTypes from 'prop-types';
import { Alert } from '@mui/material';
import { infoGalatKinerja } from 'src/apps/kepala-sekolah/apiKinerjaGuru';
import { PESAN_HASIL_TERSIMPAN } from 'src/apps/kepala-sekolah/komponen/KartuDashboard';
import KartuDashboard from 'src/apps/kepala-sekolah/desain/KartuDashboard';
import GalatTab from './GalatTab';

/**
 * Kerangka satu tab: kartu dengan keadaan memuat, galat, dan hasil. `anak(data, meta)` menggambar hasil.
 * - Galat berletak "kontrol" (400) tampil di dekat kontrol oleh tab yang punya kontrol (`kontrolDiTab`). Tab tanpa kontrol
 *   (Perangkat Ajar) menampilkannya di kartu ini, jadi 400 tidak pernah menghasilkan kartu tanpa pesan.
 * - Hasil tersimpan TIDAK ditampilkan bersama galat yang menandainya tidak aman (audit gagal tertutup, akses dicabut,
 *   sesi berakhir, konteks berubah). Pada galat lain hasil tersimpan tetap tampil dengan pernyataan bahwa pembaruan terakhir gagal.
 * - `pesanTidakAktif`: kueri nonaktif (mis. rentang tidak sah) tidak memuat, tidak galat, dan tidak berisi; kartu tidak boleh
 *   kosong, jadi pesan ini tampil sebagai gantinya.
 * - `cakupan`: cakupan tenggat endpoint tab ini (tombol Coba lagi terkunci selama Retry-After endpoint ini).
 */
const KartuTab = ({
  judul, sub, kueri, aksi, tinggiMuat = 160, anak, cakupan, kontrolDiTab = false, refJudul, jabatanKecil, pesanTidakAktif = null,
}) => {
  const info = infoGalatKinerja(kueri);
  const diKontrol = Boolean(info) && info.letak === 'kontrol' && kontrolDiTab;
  const galatHasil = info && !diKontrol ? info : null;
  const nonaktif = Boolean(pesanTidakAktif) && !kueri.data && !kueri.isError && !kueri.isLoading && kueri.fetchStatus === 'idle';
  const bolehTampil = Boolean(kueri.data) && (!info || diKontrol || info.dataLamaAman);
  return (
    <KartuDashboard
      judul={judul}
      sub={sub}
      meta={bolehTampil ? kueri.data.meta : undefined}
      memuat={kueri.isLoading}
      aksi={aksi}
      tinggiMuat={tinggiMuat}
      refJudul={refJudul}
    >
      {nonaktif && <Alert severity="warning">{pesanTidakAktif}</Alert>}
      {galatHasil && <GalatTab info={galatHasil} onUlang={() => kueri.refetch()} memuat={kueri.isFetching} cakupan={cakupan} jabatanKecil={jabatanKecil} />}
      {galatHasil && bolehTampil && <Alert severity="warning" sx={{ mb: 1.5 }}>{PESAN_HASIL_TERSIMPAN}</Alert>}
      {bolehTampil && anak(kueri.data.data, kueri.data.meta, kueri.data)}
    </KartuDashboard>
  );
};

KartuTab.propTypes = {
  judul: PropTypes.string.isRequired,
  kueri: PropTypes.object.isRequired,
  aksi: PropTypes.node,
  sub: PropTypes.node,
  tinggiMuat: PropTypes.number,
  anak: PropTypes.func.isRequired,
  cakupan: PropTypes.string.isRequired,
  kontrolDiTab: PropTypes.bool,
  refJudul: PropTypes.oneOfType([PropTypes.func, PropTypes.shape({ current: PropTypes.any })]),
  jabatanKecil: PropTypes.string,
  pesanTidakAktif: PropTypes.string,
};

export default KartuTab;
