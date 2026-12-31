import PropTypes from 'prop-types';
import { Alert, Box, Typography } from '@mui/material';
import { LABEL_BIDANG, LABEL_PLATFORM, adalahBelumDiatur } from './aturanVersiAplikasi';

const FORMAT_WAKTU = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short',
});

const waktuUbah = (iso) => {
  const waktu = iso ? new Date(iso) : null;
  return waktu && !Number.isNaN(waktu.getTime()) ? FORMAT_WAKTU.format(waktu) : 'waktu tidak tercatat';
};

/** Server hanya mengirim id akun pengubah (`diubah_oleh`), tanpa nama. */
const pengubah = (id, userId) => {
  if (id === null) return 'akun yang tidak tercatat';
  return String(id) === String(userId) ? `akun ini (ID ${id})` : `akun dengan ID ${id}`;
};

/** Nilai yang berlaku di server. Semua nilai tampil sebagai teks polos. */
const RingkasanTersimpan = ({ tersimpan, userId }) => {
  if (adalahBelumDiatur(tersimpan)) {
    return (
      <Alert severity="info">
        {`Belum diatur. Aplikasi ${LABEL_PLATFORM[tersimpan.platform]} tidak menerima ajakan maupun paksaan pembaruan.`}
      </Alert>
    );
  }

  const butir = [
    [LABEL_BIDANG.versi_terbaru, tersimpan.versi_terbaru],
    [LABEL_BIDANG.kode_build_terbaru, tersimpan.kode_build_terbaru],
    [LABEL_BIDANG.kode_build_minimum, tersimpan.kode_build_minimum],
    [LABEL_BIDANG.url_unduh, tersimpan.url_unduh],
    [LABEL_BIDANG.pesan, tersimpan.pesan || 'Tidak ada'],
  ];

  return (
    <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 2 }}>
      <Typography variant="subtitle2" sx={{ mb: 1 }}>Tersimpan di server</Typography>
      {butir.map(([label, nilai]) => (
        <Box key={label} sx={{ mb: 1 }}>
          <Typography variant="caption" color="textSecondary" display="block">{label}</Typography>
          <Typography variant="body2" fontWeight={600} sx={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>
            {nilai}
          </Typography>
        </Box>
      ))}
      <Typography variant="caption" color="textSecondary" display="block">
        {`Terakhir diubah ${waktuUbah(tersimpan.diubah_pada)} oleh ${pengubah(tersimpan.diubah_oleh, userId)}.`}
      </Typography>
    </Box>
  );
};

RingkasanTersimpan.propTypes = {
  tersimpan: PropTypes.object.isRequired,
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
};

export default RingkasanTersimpan;
