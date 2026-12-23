import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import {
  Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Skeleton, Typography, useMediaQuery,
} from '@mui/material';
import axiosInstance from 'src/utils/axiosInstance';
import { GalatKartu } from '../../kepala-sekolah/komponen/KartuDashboard';
import { useArahkanBilaTerlarang } from '../../kepala-sekolah/usePenggunaKepsek';
import { OPSI_KUERI_LAPORAN_KALENDER } from '../../agenda-akademik/apiLaporanKalender';
import { ambilRincian, kunciRincian } from './apiCakupanTp';
import { BELUM_ADA_TP, judulOffering, teksPertemuanTp, teksTercakup } from './aturanCakupanTp';

/** Daftar TP satu mapel kelas, per pengampu. Dipasang hanya selagi terbuka: satu permintaan per mapel kelas yang dibuka. */
const DialogRincianTp = ({ userId, semesterId, offering, onTutup }) => {
  const layarSempit = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  const kueri = useQuery({
    queryKey: kunciRincian(userId, semesterId, offering.offering_id),
    queryFn: ({ signal }) => ambilRincian(axiosInstance, { semesterId, offeringId: offering.offering_id }, signal),
    ...OPSI_KUERI_LAPORAN_KALENDER,
  });
  useArahkanBilaTerlarang(kueri.isError ? kueri.error : null);
  const galat = kueri.isError ? (kueri.error?.info ?? { pesan: kueri.error?.message, bisaCobaLagi: true }) : null;

  return (
    <Dialog open onClose={onTutup} fullWidth maxWidth="sm" fullScreen={layarSempit} aria-labelledby="judul-rincian-tp">
      <DialogTitle id="judul-rincian-tp" sx={{ overflowWrap: 'anywhere' }}>{judulOffering(offering)}</DialogTitle>
      <DialogContent dividers>
        {galat && <GalatKartu pesan={galat.pesan} onUlang={galat.bisaCobaLagi ? () => kueri.refetch() : undefined} />}
        {!galat && !kueri.data && <Skeleton variant="rounded" height={160} aria-label="Memuat daftar TP" />}
        {!galat && kueri.data && kueri.data.pengampu.map((g) => (
          <Box key={g.guru_id} component="section" aria-label={g.nama} sx={{ mb: 3, '&:last-of-type': { mb: 0 } }}>
            <Typography component="h3" variant="subtitle1" fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>{g.nama}</Typography>
            <Typography variant="body2" color="text.secondary">
              {g.tp.length ? `TP tercakup ${teksTercakup(g)}` : BELUM_ADA_TP}
            </Typography>
            <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
              {g.tp.map((tp) => (
                <Box component="li" key={tp.id} sx={{ py: 1.25, borderBottom: '1px solid', borderColor: 'divider', overflowWrap: 'anywhere' }}>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                    {[tp.bab, tp.kode].filter(Boolean).join(' · ')}
                  </Typography>
                  <Typography variant="body2">{tp.rumusan}</Typography>
                  <Typography variant="body2" fontWeight={600}>{teksPertemuanTp(tp)}</Typography>
                </Box>
              ))}
            </Box>
          </Box>
        ))}
      </DialogContent>
      <DialogActions>
        <Button onClick={onTutup}>Tutup</Button>
      </DialogActions>
    </Dialog>
  );
};

DialogRincianTp.propTypes = {
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired,
  semesterId: PropTypes.string.isRequired,
  offering: PropTypes.shape({ offering_id: PropTypes.string.isRequired, mapel: PropTypes.object, kelas: PropTypes.object }).isRequired,
  onTutup: PropTypes.func.isRequired,
};

export default DialogRincianTp;
