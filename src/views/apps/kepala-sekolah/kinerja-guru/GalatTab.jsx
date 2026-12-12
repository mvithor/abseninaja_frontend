import PropTypes from 'prop-types';
import { Alert, Button } from '@mui/material';
import { PESAN_SIAP_COBA_LAGI, PESAN_TERLALU_BANYAK_KINERJA } from 'src/apps/kepala-sekolah/apiKinerjaGuru';
import { pesanAksesDitolak } from 'src/apps/kepala-sekolah/jabatan';
import useSisaTenggat from 'src/apps/kepala-sekolah/useSisaTenggat';

const SEVERITAS = Object.freeze({
  batas_laju: 'warning', layanan_sementara: 'warning', belum_tersedia: 'info', tidak_ditemukan: 'info', konteks_berubah: 'info',
});

/**
 * Galat satu tab. Satu tab galat tidak menggagalkan halaman. Pada 429 (`Retry-After`), tombol "Coba lagi" terkunci
 * sampai tenggat endpoint tab ini habis (`cakupan` per endpoint; endpoint lain tidak ikut tertahan). Saat sisa menjadi
 * nol, teks hitung mundur diganti pesan siap coba lagi. Selama memuat pun terkunci. 403 tidak punya tombol dan tidak
 * diulang otomatis.
 */
const GalatTab = ({
  info, onUlang, memuat = false, cakupan, jabatanKecil,
}) => {
  const sisa = useSisaTenggat(cakupan);
  if (!info) return null;
  const tertahan = sisa > 0;
  let { pesan } = info;
  // Pesan akses mengikuti label jabatan sekolah (kepala madrasah untuk MI, MTs, MA).
  if (info.jenis === 'akses_ditolak') pesan = pesanAksesDitolak(jabatanKecil);
  if (info.jenis === 'batas_laju') pesan = tertahan ? PESAN_TERLALU_BANYAK_KINERJA(sisa) : PESAN_SIAP_COBA_LAGI;
  return (
    <Alert
      severity={SEVERITAS[info.jenis] ?? 'error'}
      role="alert"
      sx={{ alignItems: 'center', mb: 1.5 }}
      action={info.bisaCobaLagi && onUlang ? (
        <Button color="inherit" size="small" onClick={onUlang} disabled={memuat || tertahan}>Coba lagi</Button>
      ) : null}
    >
      {pesan}
    </Alert>
  );
};

GalatTab.propTypes = {
  info: PropTypes.shape({
    jenis: PropTypes.string, pesan: PropTypes.string, bisaCobaLagi: PropTypes.bool,
  }),
  onUlang: PropTypes.func,
  memuat: PropTypes.bool,
  cakupan: PropTypes.string.isRequired,
  jabatanKecil: PropTypes.string,
};

export default GalatTab;
