import { useState } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions,
  Button, Box, Typography, Switch, FormControlLabel,
  CircularProgress, IconButton, Divider,
} from '@mui/material';
import Grid from '@mui/material/Grid';
import { IconDownload, IconX } from '@tabler/icons-react';
import axiosInstance from 'src/utils/axiosInstance';
import AlertOtomatis from 'src/components/alerts/AlertOtomatis';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import PemilihTanggal from 'src/components/forms/pemilih/PemilihTanggal';
import { tanggalKeYMD, ymdKeTanggal } from 'src/components/forms/pemilih/formatPemilih';

const today = () => new Date().toISOString().slice(0, 10);

// Isian tanggal memakai CustomFormLabel + PemilihTanggal; id dipakai htmlFor. Nilai tetap string YYYY-MM-DD
// (kosong = ''), dikonversi ke Date hanya di tepi komponen.
const IsianTanggal = ({ id, label, value, onChange }) => (
  <Grid size={{ xs: 12, sm: 6 }}>
    <CustomFormLabel htmlFor={id} sx={{ mt: 0 }}>{label}</CustomFormLabel>
    <PemilihTanggal
      id={id}
      value={ymdKeTanggal(value)}
      onChange={(tanggal) => onChange(tanggalKeYMD(tanggal) ?? '')}
      slotProps={{ textField: { size: 'small' } }}
    />
  </Grid>
);

const awalBulanIni = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10);
};

const ExportLaporanKehadiranDialog = ({ open, onClose }) => {
  const [tanggalMulai, setTanggalMulai] = useState(awalBulanIni);
  const [tanggalAkhir, setTanggalAkhir] = useState(today);
  const [withPrev, setWithPrev] = useState(false);
  const [prevMulai, setPrevMulai] = useState('');
  const [prevAkhir, setPrevAkhir] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleDownload = async () => {
    setError('');

    if (!tanggalMulai || !tanggalAkhir) {
      setError('Tanggal mulai dan tanggal akhir wajib diisi.');
      return;
    }
    if (tanggalMulai > tanggalAkhir) {
      setError('Tanggal mulai tidak boleh sesudah tanggal akhir.');
      return;
    }
    if (withPrev && (!prevMulai || !prevAkhir)) {
      setError('Isi kedua tanggal periode pembanding atau nonaktifkan perbandingan.');
      return;
    }

    setLoading(true);
    try {
      const params = { tanggal_mulai: tanggalMulai, tanggal_akhir: tanggalAkhir };
      if (withPrev && prevMulai && prevAkhir) {
        params.tanggal_mulai_prev = prevMulai;
        params.tanggal_akhir_prev = prevAkhir;
      }

      const res = await axiosInstance.get(
        '/api/v1/admin-sekolah/download/laporan-kehadiran-gerbang',
        { params, responseType: 'blob' },
      );

      const url = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Laporan_Kehadiran_Gerbang_${tanggalMulai}_${tanggalAkhir}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      onClose();
    } catch (err) {
      // Jika backend kirim blob error (JSON dalam blob), coba parse pesannya
      if (err.response?.data instanceof Blob) {
        try {
          const text = await err.response.data.text();
          const json = JSON.parse(text);
          setError(json.msg || 'Gagal mengunduh laporan.');
        } catch {
          setError('Gagal mengunduh laporan.');
        }
      } else {
        setError(err.response?.data?.msg || 'Gagal mengunduh laporan.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    if (!loading) onClose();
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="xs" fullWidth aria-labelledby="judul-unduh-laporan-kehadiran">
      <DialogTitle id="judul-unduh-laporan-kehadiran" sx={{ fontWeight: 600, pb: 0.5, pr: 6 }}>
        Unduh Laporan Kehadiran Gerbang
      </DialogTitle>
      <IconButton
        size="small"
        aria-label="Tutup"
        onClick={handleClose}
        disabled={loading}
        sx={{ position: 'absolute', right: 12, top: 12 }}
      >
        <IconX size={18} />
      </IconButton>
      <Typography variant="caption" sx={{ display: 'block', px: 3, pb: 1.5, color: 'text.secondary' }}>
        Laporan berupa berkas PDF.
      </Typography>

      <Divider />

      <DialogContent sx={{ pt: 2.5 }}>
        {error && (
          <AlertOtomatis severity="error" durasi={0} tombolTutup onTutup={() => setError('')} sx={{ mb: 2 }}>
            {error}
          </AlertOtomatis>
        )}

        <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
          Periode laporan
        </Typography>

        <Grid container spacing={1.5} sx={{ mb: 2 }}>
          <IsianTanggal id="laporan-tanggal-mulai" label="Tanggal mulai" value={tanggalMulai} onChange={setTanggalMulai} />
          <IsianTanggal id="laporan-tanggal-akhir" label="Tanggal akhir" value={tanggalAkhir} onChange={setTanggalAkhir} />
        </Grid>

        <Divider sx={{ mb: 2 }} />

        {/* Toggle perbandingan */}
        <FormControlLabel
          control={
            <Switch
              checked={withPrev}
              onChange={(e) => setWithPrev(e.target.checked)}
              size="small"
            />
          }
          label={
            <Box>
              <Typography variant="body2" fontWeight={600}>
                Sertakan perbandingan periode sebelumnya
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                PDF memuat tambahan tren dan grafik perbandingan.
              </Typography>
            </Box>
          }
          sx={{ alignItems: 'flex-start', mb: withPrev ? 2 : 0 }}
        />

        {withPrev && (
          <Grid container spacing={1.5} sx={{ mt: 1 }}>
            <IsianTanggal id="laporan-mulai-pembanding" label="Tanggal mulai pembanding" value={prevMulai} onChange={setPrevMulai} />
            <IsianTanggal id="laporan-akhir-pembanding" label="Tanggal akhir pembanding" value={prevAkhir} onChange={setPrevAkhir} />
          </Grid>
        )}
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
        <Button variant="outlined" color="secondary" disabled={loading} onClick={handleClose}>
          Batal
        </Button>
        <Button
          variant="contained"
          startIcon={loading ? <CircularProgress size={16} color="inherit" /> : <IconDownload size={16} />}
          onClick={handleDownload}
          disabled={loading || !tanggalMulai || !tanggalAkhir}
        >
          {loading ? 'Mengunduh...' : 'Unduh PDF'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ExportLaporanKehadiranDialog;
