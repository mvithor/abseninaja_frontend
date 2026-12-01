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
import { IconFileTypeDocx, IconUpload } from '@tabler/icons-react';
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
import {
  labelPenugasan,
  MAX_PDF_SIZE_LABEL,
  STATUS_PERANGKAT,
} from 'src/components/perangkat-ajar/perangkatAjarConfig';
import PilihBerkas from 'src/components/perangkat-ajar/PilihBerkas';
import { galatMengunciKirim, uraiGalatPerangkat } from 'src/components/perangkat-ajar/galatPerangkat';
import { kirimPerangkatAjar } from 'src/components/perangkat-ajar/kirimPerangkatAjar';
import { TERIMA_WORD, validasiFileWord } from 'src/components/perangkat-ajar/lampiranWord';

// Lampiran Word pertama pada versi yang sudah ber-PDF: tidak membuat versi dan tidak mengubah status.
// `target` = { penugasan, dokumen }; induk memberi `key` per dokumen.
const LampiranWordDialog = ({ target, lampiranWord = false, onClose, onSuccess }) => {
  const queryClient = useQueryClient();
  const terpasangRef = useRef(true);
  // Penjaga sinkron: klik kedua dapat tiba sebelum render ulang menonaktifkan tombol.
  const mengirimRef = useRef(false);
  const [word, setWord] = useState(null);
  const [errorWord, setErrorWord] = useState('');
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
  const versi = dokumen.versi_terakhir;

  const mutation = useMutation({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationKey: ['lampirkanWordPerangkatAjar'],
    mutationFn: () => kirimPerangkatAjar({
      word,
      tersimpan: { dokumenId: dokumen.id, versi },
      onStatus: (status) => {
        if (terpasangRef.current) setStatusUnggah(status);
      },
      onUploadProgress: (e) => {
        if (terpasangRef.current && e.total) {
          setProgress(Math.round((e.loaded * 100) / e.total));
        }
      },
    }),
    onSuccess: () => {
      invalidasiDaftarUnggah(queryClient, 'perangkatAjar');
      if (!terpasangRef.current) return;
      setStatusUnggah(null);
      setGalatUnggah(null);
      onSuccess(`Word ${dokumen.jenis?.label || 'perangkat ajar'} terlampir pada versi ${versi}.`);
    },
    onError: (err) => {
      const dasar = ekstrakInfoGalatUnggah(err);
      if (dasar.dibatalkan) return;
      const info = uraiGalatPerangkat(dasar);
      if (info.muatUlangDaftar) {
        queryClient.invalidateQueries({ queryKey: ['guru-perangkat-saya'] });
      }
      if (!terpasangRef.current) return;
      setProgress(0);
      setStatusUnggah(null);
      setGalatUnggah(info);
    },
    onSettled: () => {
      mengirimRef.current = false;
    },
  });

  const handlePilihWord = (terpilih) => {
    const pesan = validasiFileWord(terpilih);
    // Kunci hanya dibuka lewat pemeriksaan daftar atau menutup dialog, bukan dengan mengganti berkas.
    setGalatUnggah((lama) => (galatMengunciKirim(lama) ? lama : null));
    setErrorWord(pesan);
    setWord(pesan ? null : terpilih);
  };

  const tombolTerkunci = apakahKirimTerkunci({
    sedangMengirim: mutation.isPending,
    sudahBerhasil: mutation.isSuccess,
    hasilTidakPasti: Boolean(galatUnggah?.hasilTidakPasti),
    sudahPeriksaHasilTidakPasti,
  }) || Boolean(galatUnggah?.menghentikanKirim);

  const handleKirim = () => {
    if (mengirimRef.current || !lampiranWord || tombolTerkunci) return;
    const pesan = validasiFileWord(word);
    if (pesan) {
      setErrorWord(pesan);
      return;
    }
    setErrorWord('');
    setGalatUnggah(null);
    setStatusUnggah(null);
    setProgress(0);
    mengirimRef.current = true;
    mutation.mutate();
  };

  const handleClose = () => {
    if (mutation.isPending) return;
    onClose();
  };

  return (
    <Dialog open onClose={handleClose} fullWidth maxWidth="sm">
      <DialogTitle>
        Lampirkan Word {dokumen.jenis?.label || 'Perangkat Ajar'}
        <Typography variant="body2" color="text.secondary">{labelPenugasan(penugasan)}</Typography>
      </DialogTitle>
      <DialogContent dividers>
        {lampiranWord ? (
          <>
            <Typography variant="body2" sx={{ mb: 2, wordBreak: 'break-word' }}>
              Word ditempelkan pada versi {versi}{dokumen.file?.nama ? ` (${dokumen.file.nama})` : ''} tanpa membuat
              versi baru dan tanpa mengubah status. Pastikan isinya sama dengan PDF: sesudah terlampir, Word terkunci dan
              hanya dapat diganti bersama PDF baru sesudah ada permintaan revisi.
            </Typography>
            {dokumen.status === STATUS_PERANGKAT.PERLU_REVISI && (
              <Alert severity="warning" sx={{ mb: 2 }}>
                Dokumen ini perlu revisi. Perbaikan dikirim lewat Unggah Ulang dengan PDF baru; Word yang dilampirkan di
                sini tidak ikut ke versi baru.
              </Alert>
            )}

            <PilihBerkas
              slot="Word"
              file={word}
              accept={TERIMA_WORD}
              ajakan="Klik untuk memilih Word"
              keterangan={`Hanya .docx, maksimal ${MAX_PDF_SIZE_LABEL}`}
              ikon={IconFileTypeDocx}
              warnaIkon="#1565C0"
              onPilih={handlePilihWord}
              terkunci={mutation.isPending}
            />
            {errorWord && <Alert severity="error" sx={{ mt: 1 }}>{errorWord}</Alert>}
          </>
        ) : (
          <Alert severity="warning">
            Lampiran Word tidak tersedia saat ini, sehingga {galatUnggah?.hasilTidakPasti
              ? 'Word belum dapat dipastikan tersimpan' : 'Word tidak dapat dikirim dari sini'}. PDF versi {versi} tetap
            tersimpan. Tutup dialog ini.
          </Alert>
        )}

        {mutation.isPending && (
          <Box sx={{ mt: 2 }}>
            <LinearProgress variant="determinate" value={progress} sx={{ height: 8, borderRadius: 4 }} />
            <Typography variant="caption" color="text.secondary">Mengunggah Word... {progress}%</Typography>
          </Box>
        )}

        <AlertStatusUnggah
          statusUnggah={statusUnggah}
          galatUnggah={lampiranWord ? galatUnggah : null}
          labelDaftar={KONFIG_DAFTAR_UNGGAH.perangkatAjar.labelDaftar}
          daftarAktifDiHalaman={KONFIG_DAFTAR_UNGGAH.perangkatAjar.daftarAktifDiHalaman}
          sedangMengirim={mutation.isPending}
          onTutup={galatMengunciKirim(galatUnggah) ? undefined : () => setGalatUnggah(null)}
          onMuatUlang={() => muatUlangDaftarLayar(queryClient, 'perangkatAjar')}
          onCobaLagi={handleKirim}
          onStatusPeriksaBerubah={setSudahPeriksaHasilTidakPasti}
          sx={{ mt: 2, mb: 0 }}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={mutation.isPending}>{lampiranWord ? 'Batal' : 'Tutup'}</Button>
        {(lampiranWord || mutation.isPending) && (
          <Button
            onClick={handleKirim}
            variant="contained"
            startIcon={<IconUpload size={16} />}
            disabled={!word || tombolTerkunci}
          >
            {mutation.isPending ? 'Mengunggah...' : 'Lampirkan'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

LampiranWordDialog.propTypes = {
  target: PropTypes.shape({
    penugasan: PropTypes.object.isRequired,
    dokumen: PropTypes.object.isRequired,
  }).isRequired,
  lampiranWord: PropTypes.bool,
  onClose: PropTypes.func.isRequired,
  onSuccess: PropTypes.func.isRequired,
};

export default LampiranWordDialog;
