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
import { IconFileTypeDocx, IconFileTypePdf, IconUpload } from '@tabler/icons-react';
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
  GURU_API,
  labelPenugasan,
  MAX_PDF_SIZE_LABEL,
  isKonflik,
  STATUS_PERANGKAT,
  validasiFilePdf,
} from 'src/components/perangkat-ajar/perangkatAjarConfig';
import PilihBerkas from 'src/components/perangkat-ajar/PilihBerkas';
import {
  petunjukWord,
  TERIMA_WORD,
  validasiFileWord,
  validasiPdfBersamaWord,
} from 'src/components/perangkat-ajar/lampiranWord';

// `target` = { penugasan, dokumen } yang akan diunggah. Dialog dirender ulang (key) per target
// oleh induknya, jadi state file/progres selalu mulai bersih.
const UnggahPerangkatAjarDialog = ({ target, lampiranWord = false, onClose, onSuccess }) => {
  const queryClient = useQueryClient();
  const terpasangRef = useRef(true);
  const [file, setFile] = useState(null);
  const [word, setWord] = useState(null);
  const [errorWord, setErrorWord] = useState('');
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
  const validasiPdf = lampiranWord ? validasiPdfBersamaWord : validasiFilePdf;
  const petunjuk = lampiranWord
    ? petunjukWord({
      kode: dokumen.jenis?.kode,
      adaWord: Boolean(word),
      revisiBerWord: isRevisi && Boolean(dokumen.sumber_word),
    })
    : null;

  const mutation = useMutation({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationKey: ['unggahPerangkatAjar'],
    mutationFn: async () => {
      const formData = new FormData();
      formData.append('penugasan_id', penugasan.id);
      formData.append('jenis', dokumen.jenis?.kode);
      formData.append('file', file);
      // Backend tanpa kemampuan lampiran_word menolak field `sumber`; `word` hanya dapat terisi bila kemampuannya ada.
      if (word) formData.append('sumber', word);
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

  const handlePilihPdf = (terpilih) => {
    const pesan = validasiPdf(terpilih);
    setGalatUnggah(null);
    setError(pesan);
    setFile(pesan ? null : terpilih);
  };

  const handlePilihWord = (terpilih) => {
    const pesan = validasiFileWord(terpilih);
    setGalatUnggah(null);
    setErrorWord(pesan);
    setWord(pesan ? null : terpilih);
  };

  const tombolUnggahTerkunci = apakahKirimTerkunci({
    sedangMengirim: mutation.isPending,
    sudahBerhasil: mutation.isSuccess,
    hasilTidakPasti: Boolean(galatUnggah?.hasilTidakPasti),
    sudahPeriksaHasilTidakPasti,
  });

  const handleUnggah = () => {
    if (tombolUnggahTerkunci) return;
    const pesan = validasiPdf(file);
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

        {petunjuk && (
          <>
            <Typography variant="body2" sx={{ mb: 2 }}>{petunjuk.penjelasan}</Typography>
            <Typography variant="subtitle2" sx={{ mb: 1 }}>PDF (wajib)</Typography>
          </>
        )}
        <PilihBerkas
          file={file}
          accept={lampiranWord ? `application/pdf,.pdf,${TERIMA_WORD}` : 'application/pdf,.pdf'}
          ajakan={lampiranWord ? 'Klik untuk memilih PDF' : 'Klik untuk memilih file'}
          keterangan={`Hanya PDF, maksimal ${MAX_PDF_SIZE_LABEL}`}
          ikon={IconFileTypePdf}
          warnaIkon="#E53935"
          onPilih={handlePilihPdf}
          terkunci={mutation.isPending}
        />
        {error && <Alert severity="error" sx={{ mt: 1 }}>{error}</Alert>}

        {petunjuk && (
          <Box sx={{ mt: 2 }}>
            <Typography variant="subtitle2" sx={{ mb: 1 }}>
              Word .docx {dokumen.jenis?.kode === 'kktp' ? '(diperlukan untuk dibaca sistem)' : '(opsional)'}
            </Typography>
            <PilihBerkas
              file={word}
              accept={TERIMA_WORD}
              ajakan="Klik untuk memilih Word"
              keterangan={`Hanya .docx, maksimal ${MAX_PDF_SIZE_LABEL}`}
              ikon={IconFileTypeDocx}
              warnaIkon="#1565C0"
              onPilih={handlePilihWord}
              terkunci={mutation.isPending}
            />
            {word && (
              <Button size="small" onClick={() => setWord(null)} disabled={mutation.isPending}>Hapus pilihan Word</Button>
            )}
            {errorWord && <Alert severity="error" sx={{ mt: 1 }}>{errorWord}</Alert>}
            {petunjuk.peringatan && <Alert severity="warning" sx={{ mt: 1 }}>{petunjuk.peringatan}</Alert>}
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
              Hanya punya Word? Pilih &quot;Simpan sebagai PDF&quot; di aplikasi pengolah kata, lalu sertakan PDF-nya.
            </Typography>
          </Box>
        )}

        {mutation.isPending && (
          <Box sx={{ mt: 2 }}>
            <LinearProgress variant="determinate" value={progress} sx={{ height: 8, borderRadius: 4 }} />
            <Typography variant="caption" color="text.secondary">Mengunggah... {progress}%</Typography>
          </Box>
        )}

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
          Setelah diunggah, dokumen menunggu validasi Waka Kurikulum. Unggah ulang hanya bisa dilakukan bila Waka
          Kurikulum meminta revisi.{lampiranWord ? ' Word yang sudah terkirim tidak dapat diganti selain lewat unggah ulang itu.' : ''}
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
  lampiranWord: PropTypes.bool,
  onClose: PropTypes.func.isRequired,
  onSuccess: PropTypes.func.isRequired,
};

export default UnggahPerangkatAjarDialog;
