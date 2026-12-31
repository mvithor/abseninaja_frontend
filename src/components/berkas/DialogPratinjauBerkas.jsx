import { useEffect, useId, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  Typography,
} from '@mui/material';
import { IconDownload, IconFile, IconRefresh, IconX } from '@tabler/icons-react';
import AlertOtomatis from '../alerts/AlertOtomatis';
import useObjectUrl from '../../hooks/useObjectUrl';
import {
  adalahJalurUnduhAman,
  bersihkanNamaBerkas,
  bisaDipratinjau,
  formatUkuranBerkas,
  jenisPratinjau,
} from '../../utils/berkas';
import {
  ambilBlobBerkas,
  ekstrakGalatUnduh,
  picuUnduhBlob,
  unduhBerkas,
} from '../../utils/unduhBerkas';

/**
 * Dialog pratinjau berkas privat (hanya JPEG, PNG, WebP, dan PDF).
 * Unduhan dimulai hanya saat dialog dibuka, dibatalkan dengan AbortSignal saat ditutup,
 * dan seluruh Object URL dicabut otomatis melalui `useObjectUrl`.
 */
export default function DialogPratinjauBerkas({ buka, berkas, judul, onTutup }) {
  const idJudul = useId();
  const [berkasTerakhir, setBerkasTerakhir] = useState(buka ? berkas ?? null : null);
  const [blob, setBlob] = useState(null);
  const [memuat, setMemuat] = useState(false);
  const [galat, setGalat] = useState('');
  const [mengunduh, setMengunduh] = useState(false);
  const [galatUnduh, setGalatUnduh] = useState('');
  const [percobaan, setPercobaan] = useState(0);
  const pengontrolUnduhRef = useRef(null);

  useEffect(() => {
    if (buka && berkas) {
      setBerkasTerakhir(berkas);
    }
  }, [buka, berkas]);

  const berkasAktif = buka ? berkas : berkas ?? berkasTerakhir;
  const berkasUnduh = berkasAktif?.unduh ?? '';
  const berkasTipe = berkasAktif?.tipe ?? '';
  const berkasNama = berkasAktif?.nama ?? '';
  const jalurAman = Boolean(berkasAktif && adalahJalurUnduhAman(berkasUnduh));
  const dapatPratinjau = Boolean(jalurAman && bisaDipratinjau(berkasTipe));
  const jenis = dapatPratinjau ? jenisPratinjau(berkasTipe) : null;
  const namaBerkas = bersihkanNamaBerkas(berkasNama);
  const ukuranTeks = formatUkuranBerkas(berkasAktif?.ukuran);
  const judulDialog = judul || namaBerkas || 'Pratinjau Berkas';

  const objectUrl = useObjectUrl(buka && dapatPratinjau ? blob : null);

  useEffect(() => () => {
    pengontrolUnduhRef.current?.abort();
    pengontrolUnduhRef.current = null;
  }, []);

  useEffect(() => {
    if (!buka) {
      pengontrolUnduhRef.current?.abort();
      pengontrolUnduhRef.current = null;
      setBlob(null);
      setMemuat(false);
      setGalat('');
      setGalatUnduh('');
      setMengunduh(false);
      return undefined;
    }

    if (!jalurAman) {
      setBlob(null);
      setMemuat(false);
      setGalat('Jalur unduhan berkas tidak valid.');
      return undefined;
    }

    if (!dapatPratinjau) {
      setBlob(null);
      setMemuat(false);
      setGalat('');
      return undefined;
    }

    const pengontrol = new AbortController();
    let aktif = true;

    setBlob(null);
    setMemuat(true);
    setGalat('');

    ambilBlobBerkas(
      { unduh: berkasUnduh, tipe: berkasTipe, nama: berkasNama },
      { signal: pengontrol.signal, untukPratinjau: true }
    )
      .then((hasil) => {
        if (!aktif) return;
        setBlob(hasil.blob);
      })
      .catch(async (err) => {
        if (!aktif) return;
        const info = await ekstrakGalatUnduh(err);
        if (!aktif || info.dibatalkan) return;
        setGalat(info.pesan);
      })
      .finally(() => {
        if (aktif) setMemuat(false);
      });

    return () => {
      aktif = false;
      pengontrol.abort();
    };
  }, [buka, berkasUnduh, berkasTipe, berkasNama, jalurAman, dapatPratinjau, percobaan]);

  const tanganiUnduh = async () => {
    if (!jalurAman || memuat || mengunduh) return;
    setGalatUnduh('');

    if (blob) {
      try {
        picuUnduhBlob(blob, namaBerkas);
      } catch {
        setGalatUnduh('Berkas gagal disimpan. Coba lagi.');
      }
      return;
    }

    const pengontrol = new AbortController();
    pengontrolUnduhRef.current?.abort();
    pengontrolUnduhRef.current = pengontrol;
    setMengunduh(true);

    try {
      await unduhBerkas(berkasAktif, { signal: pengontrol.signal });
    } catch (err) {
      const info = await ekstrakGalatUnduh(err);
      if (!info.dibatalkan) {
        setGalatUnduh(info.pesan);
      }
    } finally {
      if (pengontrolUnduhRef.current === pengontrol) {
        pengontrolUnduhRef.current = null;
      }
      setMengunduh(false);
    }
  };

  return (
    <Dialog
      open={buka}
      onClose={onTutup}
      onClick={(event) => event.stopPropagation()}
      fullWidth
      maxWidth="lg"
      aria-labelledby={idJudul}
      slotProps={{
        transition: {
          onExited: () => setBerkasTerakhir(null),
        },
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 2,
          px: 3,
          py: 2,
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <DialogTitle id={idJudul} component="h2" sx={{ p: 0 }}>
            <Typography variant="h6" component="span" noWrap display="block">
              {judulDialog}
            </Typography>
          </DialogTitle>
          {ukuranTeks ? (
            <Typography variant="caption" color="text.secondary">
              {ukuranTeks}
            </Typography>
          ) : null}
        </Box>
        <IconButton onClick={onTutup} size="small" aria-label="Tutup pratinjau berkas">
          <IconX size={18} aria-hidden="true" />
        </IconButton>
      </Box>

      <DialogContent
        dividers
        sx={{
          p: jenis === 'pdf' && objectUrl ? 0 : 2,
          minHeight: 320,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
        }}
      >
        {galatUnduh ? (
          <Box sx={{ p: jenis === 'pdf' && objectUrl ? 2 : 0, pb: 2 }}>
            <AlertOtomatis
              severity="error"
              durasi={0}
              tombolTutup
              onTutup={() => setGalatUnduh('')}
            >
              {galatUnduh}
            </AlertOtomatis>
          </Box>
        ) : null}

        {memuat ? (
          <Stack spacing={1.5} alignItems="center" justifyContent="center" sx={{ py: 6 }}>
            <CircularProgress size={32} />
            <Typography variant="body2" color="text.secondary">
              Memuat pratinjau berkas...
            </Typography>
          </Stack>
        ) : galat ? (
          <Stack spacing={2} alignItems="center" justifyContent="center" sx={{ py: 4 }}>
            <Box sx={{ width: '100%', maxWidth: 520 }}>
              <AlertOtomatis severity="error" durasi={0} onTutup={() => setGalat('')}>
                {galat}
              </AlertOtomatis>
            </Box>
            {dapatPratinjau ? (
              <Button
                variant="outlined"
                startIcon={<IconRefresh size={16} aria-hidden="true" />}
                onClick={() => setPercobaan((n) => n + 1)}
              >
                Coba Lagi
              </Button>
            ) : null}
          </Stack>
        ) : !dapatPratinjau ? (
          <Stack spacing={1.5} alignItems="center" justifyContent="center" sx={{ py: 6 }}>
            <IconFile size={40} stroke={1.5} aria-hidden="true" />
            <Typography variant="body1" align="center">
              Pratinjau tidak tersedia untuk format berkas ini.
            </Typography>
            <Typography variant="body2" color="text.secondary" align="center">
              Gunakan tombol Unduh di bawah untuk membuka berkas pada perangkat.
            </Typography>
          </Stack>
        ) : jenis === 'gambar' && objectUrl ? (
          <Box
            component="img"
            src={objectUrl}
            alt={namaBerkas}
            sx={{
              maxWidth: '100%',
              maxHeight: '70vh',
              objectFit: 'contain',
              display: 'block',
              mx: 'auto',
            }}
          />
        ) : jenis === 'pdf' && objectUrl ? (
          <Box
            component="iframe"
            src={objectUrl}
            title={judulDialog}
            sx={{
              width: '100%',
              height: '72vh',
              border: 0,
              display: 'block',
            }}
          />
        ) : null}
      </DialogContent>

      <DialogActions sx={{ px: 2.5, py: 1.5, gap: 1, flexWrap: 'wrap' }}>
        {jenis === 'pdf' && objectUrl ? (
          <Typography variant="caption" color="text.secondary" sx={{ mr: 'auto' }}>
            Bila pratinjau PDF tidak tampil di ponsel, gunakan tombol Unduh.
          </Typography>
        ) : null}
        {jalurAman ? (
          <Button
            onClick={tanganiUnduh}
            variant="outlined"
            disabled={memuat || mengunduh}
            startIcon={mengunduh ? <CircularProgress size={16} /> : <IconDownload size={16} aria-hidden="true" />}
          >
            {mengunduh ? 'Mengunduh...' : 'Unduh'}
          </Button>
        ) : null}
        <Button onClick={onTutup} variant="contained">
          Tutup
        </Button>
      </DialogActions>
    </Dialog>
  );
}

DialogPratinjauBerkas.propTypes = {
  buka: PropTypes.bool.isRequired,
  berkas: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    tipe: PropTypes.string,
    ukuran: PropTypes.number,
    nama: PropTypes.string,
    unduh: PropTypes.string,
  }),
  judul: PropTypes.string,
  onTutup: PropTypes.func.isRequired,
};
