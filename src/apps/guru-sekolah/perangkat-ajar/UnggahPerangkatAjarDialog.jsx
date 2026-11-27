import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  LinearProgress,
  Typography,
} from '@mui/material';
import { IconFileTypePdf, IconUpload } from '@tabler/icons-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { OPSI_MUTASI_TANPA_JEDA } from 'src/utils/hasilTidakPasti';
import AlertStatusUnggah from 'src/components/berkas/AlertStatusUnggah';
import { apakahKirimTerkunci } from 'src/components/berkas/keadaanFormUnggah';
import {
  KONFIG_DAFTAR_UNGGAH,
  invalidasiDaftarUnggah,
  muatUlangDaftarLayar,
} from 'src/components/berkas/muatUlangDaftar';
import { ekstrakInfoGalatUnggah } from 'src/utils/galatUnggah';
import { kirimUnggah } from 'src/utils/unggah';
import {
  formatUkuranFile,
  GURU_API,
  labelPenugasan,
  MAX_PDF_SIZE_LABEL,
  isKonflik,
  STATUS_PERANGKAT,
  validasiFilePdf,
} from 'src/components/perangkat-ajar/perangkatAjarConfig';

// `target` = { penugasan, dokumen } yang akan diunggah. Dialog dirender ulang (key) per target
// oleh induknya, jadi state file/progres selalu mulai bersih.
const UnggahPerangkatAjarDialog = ({ target, onClose, onSuccess }) => {
  const queryClient = useQueryClient();
  const inputRef = useRef(null);
  const terpasangRef = useRef(true);
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [galatUnggah, setGalatUnggah] = useState(null);
  const [statusUnggah, setStatusUnggah] = useState(null);
  const [progress, setProgress] = useState(0);
  const [sudahPeriksaHasilTidakPasti, setSudahPeriksaHasilTidakPasti] = useState(false);

  useEffect(() => {
    terpasangRef.current = true;
    return () => {
      terpasangRef.current = false;
    };
  }, []);

  const { penugasan, dokumen } = target;
  const isRevisi = dokumen?.status === STATUS_PERANGKAT.PERLU_REVISI;

  const mutation = useMutation({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationKey: ['unggahPerangkatAjar'],
    mutationFn: async () => {
      const formData = new FormData();
      formData.append('penugasan_id', penugasan.id);
      formData.append('jenis', dokumen.jenis?.kode);
      formData.append('file', file);
      const res = await kirimUnggah({
        metode: 'post',
        url: `${GURU_API}/perangkat-ajar/unggah`,
        data: formData,
        onStatus: (status) => {
          if (terpasangRef.current) setStatusUnggah(status);
        },
        onUploadProgress: (e) => {
          if (terpasangRef.current && e.total) {
            setProgress(Math.round((e.loaded * 100) / e.total));
          }
        },
      });
      return res.data;
    },
    onSuccess: (data) => {
      invalidasiDaftarUnggah(queryClient, 'perangkatAjar');
      if (!terpasangRef.current) return;
      setStatusUnggah(null);
      setGalatUnggah(null);
      onSuccess(data?.msg || `${dokumen.jenis?.label || 'Perangkat ajar'} berhasil diunggah dan menunggu validasi`);
    },
    onError: (err) => {
      const info = ekstrakInfoGalatUnggah(err);
      if (info.dibatalkan) return;
      // 409 (sudah menunggu validasi, terkunci, atau semester berubah/diarsipkan): status di halaman usang.
      if (isKonflik(err) || info.perluMuatUlang) {
        queryClient.invalidateQueries({ queryKey: ['guru-perangkat-saya'] });
      }
      if (!terpasangRef.current) return;
      setProgress(0);
      setStatusUnggah(null);
      setGalatUnggah(info);
    },
  });

  const handleFileChange = (event) => {
    const terpilih = event.target.files?.[0] || null;
    // Reset value supaya memilih file yang sama lagi tetap memicu onChange
    event.target.value = '';
    if (!terpilih) return;
    const pesan = validasiFilePdf(terpilih);
    setGalatUnggah(null);
    setError(pesan);
    setFile(pesan ? null : terpilih);
  };

  const tombolUnggahTerkunci = apakahKirimTerkunci({
    sedangMengirim: mutation.isPending,
    sudahBerhasil: mutation.isSuccess,
    hasilTidakPasti: Boolean(galatUnggah?.hasilTidakPasti),
    sudahPeriksaHasilTidakPasti,
  });

  const handleUnggah = () => {
    if (tombolUnggahTerkunci) return;
    const pesan = validasiFilePdf(file);
    if (pesan) {
      setError(pesan);
      return;
    }
    setError('');
    setGalatUnggah(null);
    setStatusUnggah(null);
    setProgress(0);
    mutation.mutate();
  };

  const handleMuatUlang = () => muatUlangDaftarLayar(queryClient, 'perangkatAjar');

  const handleClose = () => {
    if (mutation.isPending) return;
    onClose();
  };

  return (
    <Dialog open onClose={handleClose} fullWidth maxWidth="sm">
      <DialogTitle>
        {isRevisi ? 'Unggah Ulang' : 'Unggah'} {dokumen.jenis?.label || 'Perangkat Ajar'}
        <Typography variant="body2" color="text.secondary">{labelPenugasan(penugasan)}</Typography>
      </DialogTitle>
      <DialogContent dividers>
        {isRevisi && dokumen.feedback_terakhir?.catatan && (
          <Alert severity="error" sx={{ mb: 2, whiteSpace: 'pre-line' }}>
            <strong>Catatan revisi Waka Kurikulum:</strong>
            <br />
            {dokumen.feedback_terakhir.catatan}
          </Alert>
        )}

        <Box
          onClick={() => !mutation.isPending && inputRef.current?.click()}
          sx={{
            border: '2px dashed',
            borderColor: file ? 'primary.main' : 'divider',
            borderRadius: 2,
            p: 3,
            textAlign: 'center',
            cursor: mutation.isPending ? 'default' : 'pointer',
            '&:hover': { borderColor: 'primary.main' },
          }}
        >
          <input ref={inputRef} type="file" accept="application/pdf,.pdf" hidden onChange={handleFileChange} />
          {file ? (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1 }}>
              <IconFileTypePdf size={32} color="#E53935" />
              <Box sx={{ textAlign: 'left', minWidth: 0 }}>
                <Typography variant="subtitle1" noWrap>{file.name}</Typography>
                <Typography variant="caption" color="text.secondary">{formatUkuranFile(file.size)} · klik untuk ganti file</Typography>
              </Box>
            </Box>
          ) : (
            <>
              <IconUpload size={32} />
              <Typography variant="subtitle1" sx={{ mt: 1 }}>Klik untuk memilih file</Typography>
              <Typography variant="caption" color="text.secondary">Hanya PDF, maksimal {MAX_PDF_SIZE_LABEL}</Typography>
            </>
          )}
        </Box>

        {mutation.isPending && (
          <Box sx={{ mt: 2 }}>
            <LinearProgress variant="determinate" value={progress} sx={{ height: 8, borderRadius: 4 }} />
            <Typography variant="caption" color="text.secondary">Mengunggah... {progress}%</Typography>
          </Box>
        )}

        {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}

        <AlertStatusUnggah
          statusUnggah={statusUnggah}
          galatUnggah={galatUnggah}
          labelDaftar={KONFIG_DAFTAR_UNGGAH.perangkatAjar.labelDaftar}
          daftarAktifDiHalaman={KONFIG_DAFTAR_UNGGAH.perangkatAjar.daftarAktifDiHalaman}
          sedangMengirim={mutation.isPending}
          onTutup={() => setGalatUnggah(null)}
          onMuatUlang={handleMuatUlang}
          onCobaLagi={handleUnggah}
          onStatusPeriksaBerubah={setSudahPeriksaHasilTidakPasti}
          sx={{ mt: 2, mb: 0 }}
        />

        <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
          Setelah diunggah, dokumen menunggu validasi Waka Kurikulum. Anda baru bisa mengunggah ulang
          bila Waka Kurikulum meminta revisi.
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={mutation.isPending}>Batal</Button>
        <Button
          onClick={handleUnggah}
          variant="contained"
          startIcon={<IconUpload size={16} />}
          disabled={!file || tombolUnggahTerkunci}
        >
          {mutation.isPending ? 'Mengunggah...' : 'Unggah'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

UnggahPerangkatAjarDialog.propTypes = {
  target: PropTypes.shape({
    penugasan: PropTypes.object.isRequired,
    dokumen: PropTypes.object.isRequired,
  }).isRequired,
  onClose: PropTypes.func.isRequired,
  onSuccess: PropTypes.func.isRequired,
};

export default UnggahPerangkatAjarDialog;
