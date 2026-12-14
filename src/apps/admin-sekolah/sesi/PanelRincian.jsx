// STUB (penulis 4): panel samping rincian satu sesi. Kontrak props:
//   sesiId    sesi yang dibuka; null = panel tertutup
//   tanggal   'YYYY-MM-DD' sesi itu
//   sesiAwal  baris daftar untuk kepala panel sebelum rincian tiba; boleh null
//   meta      meta daftar (zona, jam server, hari ini); boleh null
//   onTutup   menutup panel
// Rincian diambil di sini lewat `useRincianSesi` (satu permintaan per sesi yang dibuka). Toast tetap tampil di samping
// panel (ToastSesi.jsx). Nama murid dan isi jurnal hanya ditampilkan: jangan ke log, URL, penyimpanan, atau telemetri.
import PropTypes from 'prop-types';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';
import { tanggalRingkas } from './aturan.js';
import { pesanGalatSesi } from './api.js';
import { useRincianSesi } from './kueri.js';
import PenandaStatus from './PenandaStatus.jsx';
import TombolIngatkan from './TombolIngatkan.jsx';
import { bentukMeta, bentukSesi } from './bentuk.js';

const PanelRincian = ({ sesiId = null, tanggal, sesiAwal = null, meta = null, onTutup }) => {
  const kueri = useRincianSesi(sesiId, tanggal);
  const sesi = kueri.data?.rincian ?? sesiAwal;
  return (
    <Dialog open={Boolean(sesiId)} onClose={onTutup} fullWidth maxWidth="xs" aria-labelledby="sesi-rincian-judul">
      <DialogTitle id="sesi-rincian-judul">Rincian sesi</DialogTitle>
      <DialogContent>
        {kueri.isError && <Typography role="alert">{pesanGalatSesi(kueri.error).pesan}</Typography>}
        {sesi && (
          <Box>
            <Typography variant="body2">{`${sesi.kelas.nama} · ${tanggalRingkas(tanggal)}`}</Typography>
            <Typography variant="subtitle2">{sesi.guru?.nama ?? '-'}</Typography>
            <Typography variant="body2">{`${sesi.mapel.nama} · ${sesi.jamMulai} sampai ${sesi.jamSelesai}`}</Typography>
            <PenandaStatus status={sesi.status} />
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        {sesi && <TombolIngatkan sesi={sesi} meta={meta ?? undefined} besar />}
        <Button variant="text" onClick={onTutup}>Tutup</Button>
      </DialogActions>
    </Dialog>
  );
};

PanelRincian.propTypes = {
  sesiId: PropTypes.string,
  tanggal: PropTypes.string.isRequired,
  sesiAwal: bentukSesi,
  meta: bentukMeta,
  onTutup: PropTypes.func.isRequired,
};

export default PanelRincian;
