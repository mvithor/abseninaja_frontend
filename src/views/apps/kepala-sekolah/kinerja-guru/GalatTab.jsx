import PropTypes from 'prop-types';
import { Alert, Button } from '@mui/material';
import { PESAN_TERLALU_BANYAK_KINERJA } from 'src/apps/kepala-sekolah/apiKinerjaGuru';
import { CAKUPAN } from 'src/apps/kepala-sekolah/tenggat';
import useSisaTenggat from 'src/apps/kepala-sekolah/useSisaTenggat';

const SEVERITAS = Object.freeze({
  batas_laju: 'warning', layanan_sementara: 'warning', belum_tersedia: 'info', tidak_ditemukan: 'info',
});

/**
 * Galat satu tab. Satu tab galat tidak menggagalkan halaman. Pada 429 (`Retry-After`), tombol "Coba lagi" terkunci
 * sampai tenggat per sesi habis (penyimpan tenggat yang sama dengan layar lain); selama memuat pun terkunci.
 * 403 tidak punya tombol dan tidak diulang otomatis.
 */
const GalatTab = ({ info, onUlang, memuat = false }) => {
  const sisa = useSisaTenggat(CAKUPAN.semua);
  if (!info) return null;
  const tertahan = sisa > 0;
  const pesan = info.jenis === 'batas_laju' && tertahan ? PESAN_TERLALU_BANYAK_KINERJA(sisa) : info.pesan;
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
};

export default GalatTab;
