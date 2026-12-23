import PropTypes from 'prop-types';
import { Alert } from '@mui/material';
import { IconLock } from '@tabler/icons-react';
import BilahGalatBk from '../tampilan/BilahGalatBk';
import { RangkaBaris } from '../tampilan/potonganBk';

/** Pengganti isi rincian jadwal selagi aksesnya belum terbukti: ditolak, gagal, atau masih dimuat. Tanpa data jadwal. */
const KeadaanRincian = ({ ditolak = false, gagal = false, onCobaLagi }) => {
  if (ditolak) {
    return (
      <Alert severity="warning" icon={<IconLock size={20} />} sx={{ mb: '16px' }}>
        Jadwal ini tidak lagi dapat dibuka. Jadwal mungkin sudah dihapus atau aksesnya berubah.
      </Alert>
    );
  }
  return (
    <div style={{ paddingBottom: 16 }}>
      {gagal ? (
        <BilahGalatBk judul="Rincian jadwal belum bisa dimuat" onCobaLagi={onCobaLagi}>
          Akses ke jadwal ini belum bisa diperiksa.
        </BilahGalatBk>
      ) : (
        <RangkaBaris jumlah={3} />
      )}
    </div>
  );
};

KeadaanRincian.propTypes = { ditolak: PropTypes.bool, gagal: PropTypes.bool, onCobaLagi: PropTypes.func };

export default KeadaanRincian;
