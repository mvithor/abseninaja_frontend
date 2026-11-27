import { useEffect, useId, useRef } from 'react';
import PropTypes from 'prop-types';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material';
import CatatanSesudahMuatUlang from 'src/components/alerts/CatatanSesudahMuatUlang';
import PanelHasilTidakPasti from 'src/components/alerts/PanelHasilTidakPasti';
import { bolehKirimSasaran } from 'src/utils/hasilTidakPasti';
import PanelTautanAktivasiWali from '../PanelTautanAktivasiWali';
import { CATATAN_ULANG_TAUTAN_AMAN } from '../tautanAktivasiWali';

/**
 * Dialog konfirmasi dan hasil penerbitan ulang tautan aktivasi wali pada daftar wali.
 * - Konfirmasi menjelaskan bahwa tautan lama tidak berlaku lagi dan tautan baru berlaku 24 jam.
 * - Kunci sinkron `kunciKirimRef` mencegah kirim ganda sebelum render ulang.
 * - Panel hasil memakai ulang `PanelTautanAktivasiWali` dan hilang saat dialog ditutup.
 */
export default function DialogTerbitkanTautanWali({
  open,
  sasaran = null,
  memproses = false,
  hasil = null,
  galat = null,
  entriKunci = null,
  catatan = null,
  onMuatUlang,
  onTutupCatatan,
  onTutup,
  onKonfirmasi,
}) {
  const kunciKirimRef = useRef(false);
  const idDasar = useId();
  const idJudul = `${idDasar}-judul`;

  const terkunci = !bolehKirimSasaran({ entriKunci, memproses: false });
  const tidakDapatDitutup = memproses || Boolean(entriKunci?.sedangMuatUlang);

  useEffect(() => {
    if (!open || !memproses) {
      kunciKirimRef.current = false;
    }
  }, [open, memproses, galat, hasil]);

  const handleTutup = () => {
    if (tidakDapatDitutup) return;
    kunciKirimRef.current = false;
    onTutup?.();
  };

  const handleKonfirmasi = () => {
    if (memproses || kunciKirimRef.current || terkunci || !sasaran?.id) return;
    kunciKirimRef.current = true;
    try {
      const res = onKonfirmasi?.();
      if (res && typeof res.then === 'function') {
        Promise.resolve(res).then(
          () => { kunciKirimRef.current = false; },
          () => { kunciKirimRef.current = false; },
        );
      }
    } catch (err) {
      kunciKirimRef.current = false;
      throw err;
    }
  };

  const namaWali = sasaran?.namaWali || 'wali ini';
  const namaMurid = sasaran?.namaMurid || '';
  const tampilkanHasil = Boolean(hasil);
  const pesanGalat = galat?.hasilTidakPasti ? '' : (galat?.pesan || '');

  return (
    <Dialog
      open={open}
      onClose={handleTutup}
      disableEscapeKeyDown={tidakDapatDitutup}
      maxWidth="sm"
      fullWidth
      aria-labelledby={idJudul}
    >
      <DialogTitle id={idJudul} sx={{ fontWeight: 600, pb: 1 }}>
        {tampilkanHasil ? 'Tautan Aktivasi Baru' : 'Terbitkan Ulang Tautan Aktivasi'}
      </DialogTitle>

      <DialogContent>
        {tampilkanHasil ? (
          <Box sx={{ pt: 0.5 }}>
            <PanelTautanAktivasiWali
              pesan={hasil.pesan}
              namaWali={sasaran?.namaWali || ''}
              email={hasil.email || ''}
              totalAnak={hasil.totalAnak}
              linkAktivasi={hasil.linkAktivasi || ''}
              bungkusPaper={false}
            />
          </Box>
        ) : (
          <Stack spacing={2} sx={{ pt: 0.5 }}>
            <PanelHasilTidakPasti
              entri={entriKunci}
              labelDaftar="daftar wali"
              onMuatUlang={onMuatUlang}
              dinonaktifkan={memproses}
            />

            <CatatanSesudahMuatUlang catatan={catatan} onTutup={onTutupCatatan}>
              <Typography variant="body2">{CATATAN_ULANG_TAUTAN_AMAN}</Typography>
            </CatatanSesudahMuatUlang>

            <Typography variant="body2" color="text.secondary">
              {namaMurid
                ? `Tautan aktivasi baru akan diterbitkan untuk akun wali ${namaWali} (murid pada baris ini: ${namaMurid}).`
                : `Tautan aktivasi baru akan diterbitkan untuk akun wali ${namaWali}.`}
            </Typography>

            <Alert severity="info">
              <Box component="ul" sx={{ m: 0, pl: 2.25 }}>
                <Typography component="li" variant="body2" sx={{ mb: 0.25 }}>
                  Tautan aktivasi sebelumnya otomatis tidak berlaku lagi begitu tautan baru diterbitkan.
                </Typography>
                <Typography component="li" variant="body2" sx={{ mb: 0.25 }}>
                  Tautan aktivasi baru berlaku selama 24 jam sejak diterbitkan.
                </Typography>
                <Typography component="li" variant="body2">
                  Jika akun wali tertaut ke lebih dari satu murid di sekolah ini, tautan baru berlaku untuk akun wali tersebut (jumlah murid tertaut ditampilkan sesudah tautan diterbitkan).
                </Typography>
              </Box>
            </Alert>

            {pesanGalat && (
              <Alert severity="error" sx={{ textAlign: 'left' }}>
                {pesanGalat}
              </Alert>
            )}
          </Stack>
        )}
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2.5, pt: 1, gap: 1 }}>
        {tampilkanHasil ? (
          <Button
            type="button"
            variant="contained"
            onClick={handleTutup}
            sx={{ textTransform: 'none' }}
          >
            Tutup
          </Button>
        ) : (
          <>
            <Button
              type="button"
              variant="outlined"
              color="secondary"
              onClick={handleTutup}
              disabled={tidakDapatDitutup}
              sx={{ textTransform: 'none' }}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="contained"
              onClick={handleKonfirmasi}
              disabled={memproses || terkunci}
              startIcon={memproses ? <CircularProgress size={16} color="inherit" /> : undefined}
              sx={{ textTransform: 'none' }}
            >
              {memproses ? 'Menerbitkan...' : 'Terbitkan Tautan'}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}

DialogTerbitkanTautanWali.propTypes = {
  open: PropTypes.bool.isRequired,
  sasaran: PropTypes.shape({
    id: PropTypes.string,
    namaWali: PropTypes.string,
    namaMurid: PropTypes.string,
  }),
  memproses: PropTypes.bool,
  hasil: PropTypes.shape({
    pesan: PropTypes.string,
    email: PropTypes.string,
    linkAktivasi: PropTypes.string,
    totalAnak: PropTypes.number,
  }),
  galat: PropTypes.shape({
    pesan: PropTypes.string,
    kode: PropTypes.string,
    hasilTidakPasti: PropTypes.bool,
    retryAfterDetik: PropTypes.number,
  }),
  entriKunci: PropTypes.object,
  catatan: PropTypes.object,
  onMuatUlang: PropTypes.func.isRequired,
  onTutupCatatan: PropTypes.func.isRequired,
  onTutup: PropTypes.func.isRequired,
  onKonfirmasi: PropTypes.func.isRequired,
};
