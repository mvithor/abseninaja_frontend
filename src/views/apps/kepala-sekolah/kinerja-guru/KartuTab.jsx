import PropTypes from 'prop-types';
import { Alert } from '@mui/material';
import { infoGalatKinerja } from 'src/apps/kepala-sekolah/apiKinerjaGuru';
import KartuDashboard, { PESAN_HASIL_TERSIMPAN } from 'src/apps/kepala-sekolah/komponen/KartuDashboard';
import GalatTab from './GalatTab';

/**
 * Kerangka satu tab: kartu dengan keadaan memuat, galat, dan hasil. `anak(data, meta)` menggambar hasil.
 * - Galat berletak "kontrol" (400) tampil di dekat kontrol oleh pemakai, bukan di sini.
 * - Hasil tersimpan TIDAK ditampilkan bersama galat yang menandainya tidak aman (audit gagal tertutup, akses dicabut,
 *   sesi berakhir). Pada galat lain hasil tersimpan tetap tampil dengan pernyataan bahwa pembaruan terakhir gagal.
 */
const KartuTab = ({ judul, kueri, aksi, tinggiMuat = 160, anak }) => {
  const info = infoGalatKinerja(kueri);
  const galatHasil = info && info.letak !== 'kontrol' ? info : null;
  const bolehTampil = Boolean(kueri.data) && (!info || info.letak === 'kontrol' || info.dataLamaAman);
  return (
    <KartuDashboard
      judul={judul}
      meta={bolehTampil ? kueri.data.meta : undefined}
      memuat={kueri.isLoading}
      aksi={aksi}
      tinggiMuat={tinggiMuat}
    >
      {galatHasil && <GalatTab info={galatHasil} onUlang={() => kueri.refetch()} memuat={kueri.isFetching} />}
      {galatHasil && bolehTampil && <Alert severity="warning" sx={{ mb: 1.5 }}>{PESAN_HASIL_TERSIMPAN}</Alert>}
      {bolehTampil && anak(kueri.data.data, kueri.data.meta)}
    </KartuDashboard>
  );
};

KartuTab.propTypes = {
  judul: PropTypes.string.isRequired,
  kueri: PropTypes.object.isRequired,
  aksi: PropTypes.node,
  tinggiMuat: PropTypes.number,
  anak: PropTypes.func.isRequired,
};

export default KartuTab;
