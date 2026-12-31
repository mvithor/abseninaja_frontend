import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import { IconDownload, IconPrinter } from '@tabler/icons-react';
import { ambilQrKantin } from '../api';
import { KUNCI_KANTIN, pesanGalatKantin } from '../kantin';

const DialogQrKantin = ({ buka, onTutup }) => {
  const userId = useSelector((state) => state.user?.userId);
  const qrQuery = useQuery({
    queryKey: [KUNCI_KANTIN.qrKantin, userId],
    queryFn: ambilQrKantin,
    enabled: buka,
    staleTime: 5 * 60 * 1000,
  });

  const data = qrQuery.data;

  const handleUnduhPng = () => {
    if (!data?.qr_image_url) return;
    const tautan = document.createElement('a');
    const namaFile = String(data.nama_kantin || 'kantin')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    tautan.href = data.qr_image_url;
    tautan.download = `qr-edupay-${namaFile || 'kantin'}.png`;
    tautan.click();
  };

  const handleCetakPoster = () => {
    if (!data?.qr_image_url) return;
    const jendela = window.open('', '_blank', 'width=520,height=720');
    if (!jendela) return;
    const doc = jendela.document;
    doc.title = `QR Pembayaran ${data.nama_kantin || 'Kantin'}`;
    const style = doc.createElement('style');
    style.textContent =
      'body{font-family:system-ui,-apple-system,sans-serif;text-align:center;padding:32px;margin:0;}' +
      '.kartu{border:2px solid currentColor;border-radius:16px;padding:28px;max-width:380px;margin:0 auto;}' +
      'img{width:280px;height:280px;display:block;margin:16px auto;}' +
      'h1{font-size:22px;margin:0 0 6px;}p{margin:4px 0;font-size:14px;}.kode{font-family:monospace;font-size:11px;word-break:break-all;margin-top:12px;}';
    doc.head.appendChild(style);
    const adalahKoperasi = String(data.jenis_unit || 'KANTIN').toUpperCase() === 'KOPERASI';
    const kartu = doc.createElement('div');
    kartu.className = 'kartu';
    const sub = doc.createElement('p');
    sub.textContent = adalahKoperasi ? 'EDUPAY KOPERASI SEKOLAH' : 'EDUPAY KANTIN CASHLESS';
    const judul = doc.createElement('h1');
    judul.textContent = data.nama_kantin || 'Unit Kantin';
    const lokasi = doc.createElement('p');
    lokasi.textContent = data.lokasi
      ? `Lokasi: ${data.lokasi}`
      : adalahKoperasi
        ? 'Belanja Koperasi tidak memotong limit makan siang (mendukung Saku Koperasi)'
        : 'Scan QR ini dari E-Wallet Murid untuk membayar';
    const img = doc.createElement('img');
    img.src = data.qr_image_url;
    img.alt = `QR Pembayaran ${data.nama_kantin || 'Kantin'}`;
    const panduan = doc.createElement('p');
    panduan.textContent = '1. Scan QR dari ponsel · 2. Masukkan nominal / pilih menu · 3. Konfirmasi PIN 6 digit';
    const kode = doc.createElement('p');
    kode.className = 'kode';
    kode.textContent = data.kode_qr_kantin;
    kartu.append(sub, judul, lokasi, img, panduan, kode);
    doc.body.appendChild(kartu);
    img.onload = () => {
      jendela.focus();
      jendela.print();
    };
  };

  return (
    <Dialog open={buka} onClose={onTutup} maxWidth="xs" fullWidth aria-labelledby="judul-qr-meja-kantin">
      <DialogTitle id="judul-qr-meja-kantin">QR Pembayaran Meja Kantin</DialogTitle>
      <DialogContent dividers>
        {qrQuery.isLoading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 5 }}>
            <CircularProgress />
          </Box>
        ) : qrQuery.isError ? (
          <Alert
            severity="error"
            action={(
              <Button color="inherit" size="small" onClick={() => qrQuery.refetch()}>
                Coba lagi
              </Button>
            )}
          >
            {pesanGalatKantin(qrQuery.error, 'Gagal memuat kode QR kantin.')}
          </Alert>
        ) : (
          <Stack spacing={2} alignItems="center">
            <Alert severity="info" sx={{ width: '100%' }}>
              Tempel poster QR ini di etalase kantin. Murid dapat memindai sendiri dari ponsel lalu notifikasi pembayaran
              masuk muncul otomatis di layar ini.
            </Alert>
            <Paper variant="outlined" sx={{ p: 2.5, textAlign: 'center', width: '100%' }}>
              <Typography variant="subtitle1" fontWeight={700}>
                {data?.nama_kantin}
              </Typography>
              {data?.lokasi && (
                <Typography variant="caption" color="text.secondary" display="block">
                  {data.lokasi}
                </Typography>
              )}
              {data?.qr_image_url && (
                <Box
                  component="img"
                  src={data.qr_image_url}
                  alt={`QR Pembayaran ${data.nama_kantin || 'Kantin'}`}
                  sx={{ width: 220, height: 220, maxWidth: '100%', my: 1.5, display: 'block', mx: 'auto' }}
                />
              )}
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ fontFamily: 'monospace', wordBreak: 'break-all', display: 'block' }}
              >
                {data?.kode_qr_kantin}
              </Typography>
            </Paper>
          </Stack>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2, gap: 1, flexWrap: 'wrap' }}>
        <Button onClick={onTutup} color="inherit">
          Tutup
        </Button>
        <Button
          variant="outlined"
          startIcon={<IconDownload size={16} />}
          disabled={!data?.qr_image_url}
          onClick={handleUnduhPng}
        >
          Unduh PNG
        </Button>
        <Button
          variant="contained"
          startIcon={<IconPrinter size={16} />}
          disabled={!data?.qr_image_url}
          onClick={handleCetakPoster}
        >
          Cetak Poster
        </Button>
      </DialogActions>
    </Dialog>
  );
};

DialogQrKantin.propTypes = {
  buka: PropTypes.bool.isRequired,
  onTutup: PropTypes.func.isRequired,
};

export default DialogQrKantin;
