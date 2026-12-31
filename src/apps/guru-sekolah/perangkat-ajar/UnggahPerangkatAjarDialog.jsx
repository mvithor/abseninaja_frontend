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
import {
  labelPenugasan,
  MAX_PDF_SIZE_LABEL,
  STATUS_PERANGKAT,
  validasiFilePdf,
} from 'src/components/perangkat-ajar/perangkatAjarConfig';
import PilihBerkas from 'src/components/perangkat-ajar/PilihBerkas';
import { galatMengunciKirim, uraiGalatPerangkat } from 'src/components/perangkat-ajar/galatPerangkat';
import { kirimPerangkatAjar } from 'src/components/perangkat-ajar/kirimPerangkatAjar';
import {
  jelaskanTidakBerubah,
  perluDuaLangkah,
  petunjukWord,
  TERIMA_WORD,
  validasiFileWord,
  validasiPdfBersamaWord,
} from 'src/components/perangkat-ajar/lampiranWord';

// Dialog ini juga dibuka dari dashboard, yang tidak punya tombol Lampirkan Word.
const TOMBOL_LAMPIRKAN = 'tombol Lampirkan Word pada daftar di halaman Perangkat Ajar Saya';

// `target` = { penugasan, dokumen } yang akan diunggah. Dialog dirender ulang (key) per target
// oleh induknya, jadi state file/progres selalu mulai bersih.
const UnggahPerangkatAjarDialog = ({
  target, lampiranWord = false, draf = false, onClose, onSuccess,
}) => {
  const queryClient = useQueryClient();
  const terpasangRef = useRef(true);
  // Penjaga sinkron: klik kedua dapat tiba sebelum render ulang menonaktifkan tombol.
  const mengirimRef = useRef(false);
  // Kemampuan terkini untuk alur yang sedang berjalan.
  const lampiranWordRef = useRef(lampiranWord);
  lampiranWordRef.current = lampiranWord;
  const [file, setFile] = useState(null);
  const [word, setWord] = useState(null);
  const [errorWord, setErrorWord] = useState('');
  // Terisi bila PDF sudah tersimpan lewat langkah pertama dan Word belum; yang tersisa hanya Word.
  const [tersimpan, setTersimpan] = useState(null);
  const [error, setError] = useState('');
  const [galatUnggah, setGalatUnggah] = useState(null);
  const [statusUnggah, setStatusUnggah] = useState(null);
  const [progress, setProgress] = useState(0);
  // Jawaban `tidak_berubah`: tetap di dialog sampai guru memilih berkas lain atau menutupnya.
  const [badanTidakBerubah, setBadanTidakBerubah] = useState(null);
  // Diaktifkan guru bila server menolak ukuran gabungan yang menurut hitungan web masih muat.
  const [paksaDuaLangkah, setPaksaDuaLangkah] = useState(false);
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
  // Tanpa kemampuan lampiran_word, Word yang sempat dipilih dianggap tidak ada: field `sumber` dan rute lampiran
  // tidak dikenal server.
  const wordAktif = lampiranWord ? word : null;
  const petunjuk = lampiranWord
    ? petunjukWord({
      kode: dokumen.jenis?.kode,
      adaWord: Boolean(word),
      revisiBerWord: isRevisi && Boolean(dokumen.sumber_word),
    })
    : null;
  const tidakBerubah = badanTidakBerubah
    ? jelaskanTidakBerubah(badanTidakBerubah, { denganWord: lampiranWord })
    : null;
  // PDF sudah tersimpan, tetapi Word tidak dapat dikirim lagi: yang tersisa hanya menutup dialog.
  const lampiranHilang = Boolean(tersimpan) && !lampiranWord;
  const galatTampil = lampiranHilang || (!lampiranWord && galatUnggah?.tawarkanDuaLangkah) ? null : galatUnggah;

  const mutation = useMutation({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationKey: ['unggahPerangkatAjar'],
    mutationFn: (opsi) => kirimPerangkatAjar({
      penugasanId: penugasan.id,
      jenis: dokumen.jenis?.kode,
      pdf: file,
      word: wordAktif,
      draf,
      duaLangkah: opsi?.duaLangkah ?? perluDuaLangkah(file, wordAktif),
      tersimpan,
      wordMasihTersedia: () => lampiranWordRef.current,
      onTersimpan: (sasaran) => {
        invalidasiDaftarUnggah(queryClient, 'perangkatAjar');
        if (terpasangRef.current) setTersimpan(sasaran);
      },
      onStatus: (status) => {
        if (terpasangRef.current) setStatusUnggah(status);
      },
      onUploadProgress: (e) => {
        if (terpasangRef.current && e.total) {
          setProgress(Math.round((e.loaded * 100) / e.total));
        }
      },
    }),
    onSuccess: ({ badan, lampiranVersi, wordTertunda, lampiranTidakTersedia }) => {
      invalidasiDaftarUnggah(queryClient, 'perangkatAjar');
      if (!terpasangRef.current) return;
      setStatusUnggah(null);
      setGalatUnggah(null);
      if (badan?.tidak_berubah || lampiranTidakTersedia) {
        // Dialog tetap terbuka: berkas yang diubah dapat dikirim, atau keadaan PDF tersimpan dibaca dulu.
        mutation.reset();
        setProgress(0);
        if (badan?.tidak_berubah) setBadanTidakBerubah(badan);
        return;
      }
      const label = dokumen.jenis?.label || 'Perangkat ajar';
      const hasil = draf ? 'tersimpan sebagai draf, kirim ke Waka Kurikulum lewat Finalisasi' : 'berhasil diunggah dan menunggu validasi';
      if (lampiranVersi) {
        onSuccess(`${label} ${hasil}. Word terlampir pada versi ${lampiranVersi}.`);
        return;
      }
      const pesan = badan?.msg || `${label} ${hasil}`;
      const lanjutan = lampiranWordRef.current ? `; gunakan ${TOMBOL_LAMPIRKAN}` : '';
      onSuccess(wordTertunda ? `${pesan}. Word belum terkirim${lanjutan}.` : pesan);
    },
    onError: (err, opsi) => {
      const dasar = ekstrakInfoGalatUnggah(err);
      if (dasar.dibatalkan) return;
      const satuPermintaan = !(opsi?.duaLangkah ?? perluDuaLangkah(file, wordAktif));
      const info = uraiGalatPerangkat(dasar, { gabungan: Boolean(wordAktif) && satuPermintaan });
      // 409 (sudah menunggu validasi, terkunci, atau semester berubah/diarsipkan): status di halaman usang.
      if (info.muatUlangDaftar) {
        queryClient.invalidateQueries({ queryKey: ['guru-perangkat-saya'] });
      }
      if (!terpasangRef.current) return;
      setProgress(0);
      setStatusUnggah(null);
      setGalatUnggah({ ...info, duaLangkah: !satuPermintaan });
    },
    onSettled: () => {
      mengirimRef.current = false;
    },
  });

  // Pasangan berkas berubah: jawaban lama dan paksaan dua langkah tidak berlaku lagi.
  const berkasBerubah = () => {
    setBadanTidakBerubah(null);
    setPaksaDuaLangkah(false);
  };

  const handlePilihPdf = (terpilih) => {
    const pesan = validasiPdf(terpilih);
    berkasBerubah();
    bersihkanGalat();
    setError(pesan);
    setFile(pesan ? null : terpilih);
  };

  const handlePilihWord = (terpilih) => {
    const pesan = validasiFileWord(terpilih);
    berkasBerubah();
    bersihkanGalat();
    setErrorWord(pesan);
    setWord(pesan ? null : terpilih);
  };

  const tombolUnggahTerkunci = apakahKirimTerkunci({
    sedangMengirim: mutation.isPending,
    sudahBerhasil: mutation.isSuccess,
    hasilTidakPasti: Boolean(galatUnggah?.hasilTidakPasti),
    sudahPeriksaHasilTidakPasti,
  }) || Boolean(galatUnggah?.menghentikanKirim);

  const duaLangkah = !tersimpan && Boolean(wordAktif) && (paksaDuaLangkah || perluDuaLangkah(file, wordAktif));
  const adaBerkas = tersimpan ? Boolean(wordAktif) : Boolean(file);

  const handleUnggah = (paksa = false) => {
    if (mengirimRef.current || tombolUnggahTerkunci || lampiranHilang) return;
    const pesan = tersimpan ? '' : validasiPdf(file);
    const pesanWord = tersimpan ? validasiFileWord(wordAktif) : '';
    if (pesan || pesanWord) {
      setError(pesan);
      setErrorWord(pesanWord);
      return;
    }
    setError('');
    setErrorWord('');
    setGalatUnggah(null);
    setStatusUnggah(null);
    setProgress(0);
    if (paksa) setPaksaDuaLangkah(true);
    mengirimRef.current = true;
    mutation.mutate({ duaLangkah: paksa || duaLangkah });
  };

  // Mengganti berkas tidak membuka kunci: berkas mungkin sudah tersimpan, atau server pasti menolak lagi.
  const bersihkanGalat = () => {
    setGalatUnggah((lama) => (galatMengunciKirim(lama) ? lama : null));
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
          slot="PDF"
          file={file}
          accept={lampiranWord ? `application/pdf,.pdf,${TERIMA_WORD}` : 'application/pdf,.pdf'}
          ajakan={lampiranWord ? 'Klik untuk memilih PDF' : 'Klik untuk memilih file'}
          keterangan={`Hanya PDF, maksimal ${MAX_PDF_SIZE_LABEL}`}
          ikon={IconFileTypePdf}
          warnaIkon="#E53935"
          onPilih={handlePilihPdf}
          terkunci={mutation.isPending || Boolean(tersimpan)}
        />
        {error && <Alert severity="error" sx={{ mt: 1 }}>{error}</Alert>}

        {petunjuk && (
          <Box sx={{ mt: 2 }}>
            <Typography variant="subtitle2" sx={{ mb: 1 }}>
              Word .docx {dokumen.jenis?.kode === 'kktp' ? '(diperlukan untuk dibaca sistem)' : '(opsional)'}
            </Typography>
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
            {word && (
              <Button
                size="small"
                onClick={() => {
                  setWord(null);
                  berkasBerubah();
                }}
                disabled={mutation.isPending}
              >
                Hapus pilihan Word
              </Button>
            )}
            {errorWord && <Alert severity="error" sx={{ mt: 1 }}>{errorWord}</Alert>}
            {petunjuk.peringatan && <Alert severity="warning" sx={{ mt: 1 }}>{petunjuk.peringatan}</Alert>}
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
              Hanya punya Word? Pilih &quot;Simpan sebagai PDF&quot; di aplikasi pengolah kata, lalu sertakan PDF-nya.
            </Typography>
          </Box>
        )}

        {duaLangkah && (
          <Alert severity="info" sx={{ mt: 2 }}>
            Gabungan PDF dan Word melebihi batas 10 MiB per kiriman, jadi dikirim dua langkah: PDF dulu, lalu Word. Bila
            Word gagal, PDF tetap tersimpan dan menunggu validasi.
          </Alert>
        )}

        {tersimpan && !mutation.isPending && (
          <Alert severity="warning" sx={{ mt: 2 }}>
            PDF sudah tersimpan sebagai versi {tersimpan.versi} dan menunggu validasi.{' '}
            {lampiranHilang
              ? `Lampiran Word tidak tersedia saat ini, sehingga ${galatUnggah?.hasilTidakPasti
                ? 'Word belum dapat dipastikan tersimpan' : 'Word tidak dikirim'}. Tutup dialog ini; PDF tidak perlu `
                + 'diunggah lagi.'
              : galatUnggah?.menghentikanKirim
                ? 'Word tidak terkirim. Baca pesan di bawah, lalu tutup dan periksa daftar.'
                : `${galatUnggah?.hasilTidakPasti ? 'Word belum dapat dipastikan tersimpan.' : 'Word belum tersimpan.'} `
                  + `Kirim Word lagi dari sini tanpa mengunggah PDF, atau tutup lalu gunakan ${TOMBOL_LAMPIRKAN}.`}
          </Alert>
        )}

        {lampiranWord && !tersimpan && galatUnggah?.duaLangkah
          && (galatUnggah.hasilTidakPasti || galatUnggah.kode === 'SUDAH_DIUNGGAH') && (
          <Alert severity="info" sx={{ mt: 2 }}>
            Bila daftar yang sudah dimuat ulang menunjukkan PDF tersimpan tanpa Word, tutup dialog ini lalu gunakan{' '}
            {TOMBOL_LAMPIRKAN}. PDF tidak perlu diunggah lagi.
          </Alert>
        )}

        {tidakBerubah && <Alert severity={tidakBerubah.severity} sx={{ mt: 2 }}>{tidakBerubah.pesan}</Alert>}

        {mutation.isPending && (
          <Box sx={{ mt: 2 }}>
            <LinearProgress variant="determinate" value={progress} sx={{ height: 8, borderRadius: 4 }} />
            <Typography variant="caption" color="text.secondary">
              Mengunggah{tersimpan ? ' Word' : duaLangkah ? ' PDF' : ''}... {progress}%
            </Typography>
          </Box>
        )}

        <AlertStatusUnggah
          statusUnggah={statusUnggah}
          galatUnggah={galatTampil}
          labelDaftar={KONFIG_DAFTAR_UNGGAH.perangkatAjar.labelDaftar}
          daftarAktifDiHalaman={KONFIG_DAFTAR_UNGGAH.perangkatAjar.daftarAktifDiHalaman}
          sedangMengirim={mutation.isPending}
          onTutup={galatMengunciKirim(galatUnggah) ? undefined : () => setGalatUnggah(null)}
          onMuatUlang={handleMuatUlang}
          onCobaLagi={() => handleUnggah()}
          onStatusPeriksaBerubah={setSudahPeriksaHasilTidakPasti}
          sx={{ mt: 2, mb: 0 }}
        />

        {galatTampil?.tawarkanDuaLangkah && !tersimpan && (
          <Button variant="outlined" onClick={() => handleUnggah(true)} disabled={tombolUnggahTerkunci} sx={{ mt: 1 }}>
            Kirim dua langkah (PDF dulu, lalu Word)
          </Button>
        )}

        <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
          {draf
            ? 'Berkas disimpan sebagai draf dan belum dikirim ke Waka Kurikulum. Kirim lewat Finalisasi; unggahan baru menggantikan draf ini.'
            : 'Setelah diunggah, dokumen menunggu validasi Waka Kurikulum. Unggah ulang hanya bisa dilakukan bila Waka Kurikulum meminta revisi.'}
          {lampiranWord && !draf ? ' Word yang sudah terkirim tidak dapat diganti selain lewat unggah ulang itu.' : ''}
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={mutation.isPending}>{tersimpan || tidakBerubah ? 'Tutup' : 'Batal'}</Button>
        {(!lampiranHilang || mutation.isPending) && (
          <Button
            onClick={() => handleUnggah()}
            variant="contained"
            startIcon={<IconUpload size={16} />}
            disabled={!adaBerkas || Boolean(tidakBerubah) || tombolUnggahTerkunci}
          >
            {mutation.isPending ? 'Mengunggah...' : tersimpan ? 'Kirim Word' : 'Unggah'}
          </Button>
        )}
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
  draf: PropTypes.bool,
  onClose: PropTypes.func.isRequired,
  onSuccess: PropTypes.func.isRequired,
};

export default UnggahPerangkatAjarDialog;
